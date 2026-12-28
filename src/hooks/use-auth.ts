import type { GoogleConfirmation } from "@/hooks/use-google-confirmation"
import type { CurrentPassword, EmailChange, EmailChangeUndo, FirstPassword, GoogleReturnPlace, GoogleSignUpPrefill, NewUser, PasswordChange, PasswordReset, Session } from "@/types/api/auth"
import type { EndedSessions, FormClosers } from "@/types/auth"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { apiErrorCopy } from "@/hooks/use-api-error"
import { ignoringEndedSession, useLeaveSession } from "@/hooks/use-leave-session"
import { profileQueries } from "@/hooks/use-profile"
import { suggestUsername } from "@/hooks/use-username"
import {
  addPassword,
  cancelDeletion,
  changeEmail,
  changePassword,
  confirmDeleteRequest,
  confirmEmailChange,
  finishGoogleSignUp,
  forgotPassword,
  getGoogleSignUp,
  leaveLaneway,
  previewDeleteRequest,
  previewDeletion,
  refreshSession,
  requestDeleteLink,
  resendVerification,
  resetPassword,
  signIn,
  signOut,
  signUp,
  startGoogleConfirmation,
  startGoogleLink,
  startGoogleUndo,
  undoEmailChange,
  unlinkGoogle,
  verifyEmail,
} from "@/lib/api/auth"
import { ApiError, isReplacedGoogleSignUp, SessionEndedError } from "@/lib/api/errors"
import { listSessions } from "@/lib/api/sessions"
import { postAuthMessage } from "@/lib/auth/broadcast"
import { endBrowserSession } from "@/lib/auth/browser-state"
import { forgetGoogleStart } from "@/lib/auth/google-start"
import { forgetInvitedEmail } from "@/lib/auth/invited-email"
import { forgetPendingSignUp, rememberPendingSignUp } from "@/lib/auth/pending-sign-up"
import { safeReturnTo } from "@/lib/auth/return-to"
import { googleSignUpKeys, profileKeys } from "@/lib/queries/keys"
import { endedSessions } from "@/lib/sessions"

/** Loads a new document, because Next keeps the last user's pages mounted, with what they typed, across a client-side navigation. */
function useEnterSession(): (path: string) => void {
  const queryClient = useQueryClient()
  return (path) => {
    forgetGoogleStart()
    forgetInvitedEmail()
    forgetPendingSignUp()
    queryClient.clear()
    postAuthMessage({ type: "signed-in" })
    location.replace(path)
  }
}

export function useSignIn(returnTo: string) {
  const enter = useEnterSession()
  return useMutation({
    mutationFn: signIn,
    onSuccess: () => enter(returnTo),
  })
}

export function useSignUp() {
  const router = useRouter()
  return useMutation({
    mutationFn: signUp,
    onSuccess: (_, user: NewUser) => {
      forgetInvitedEmail()
      rememberPendingSignUp(user.email)
      router.push("/check-your-email")
    },
  })
}

export function useGoogleSignUpPrefill() {
  return useQuery({
    queryKey: googleSignUpKeys.prefill(),
    queryFn: async ({ client, signal }) => {
      const prefill = await getGoogleSignUp(signal)
      return {
        ...prefill,
        username: await suggestUsername(prefill.email, client, signal),
      }
    },
    staleTime: Infinity,
  })
}

export function useFinishGoogleSignUp({ email, returnTo }: Pick<GoogleSignUpPrefill, "email" | "returnTo">) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const enter = useEnterSession()
  return useMutation({
    mutationFn: finishGoogleSignUp,
    onError: async (error) => {
      if (isReplacedGoogleSignUp(error)) {
        await queryClient.refetchQueries({
          queryKey: googleSignUpKeys.prefill(),
        })
      }
    },
    onSuccess: ({ signedIn }) => {
      if (signedIn) {
        enter(safeReturnTo(returnTo))
        return
      }
      forgetInvitedEmail()
      rememberPendingSignUp(email)
      router.replace("/check-your-email")
    },
  })
}

export function useForgotPassword() {
  return useMutation({ mutationFn: forgotPassword })
}

export function useResendVerification() {
  return useMutation({ mutationFn: resendVerification })
}

export function useVerifyEmail() {
  const enter = useEnterSession()
  return useMutation({
    mutationFn: verifyEmail,
    onSuccess: () => enter("/"),
  })
}

async function clearRevokedCookies(): Promise<void> {
  await ignoringEndedSession(signOut).catch(() => undefined)
  endBrowserSession(null)
}

export async function endBrowserSessionUnlessLive(): Promise<void> {
  try {
    await refreshSession()
  }
  catch {
    endBrowserSession(null)
  }
}

function useEndingEverySession<Variables>(send: (variables: Variables) => Promise<void>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (variables: Variables) => {
      await send(variables)
      await clearRevokedCookies()
    },
    onSuccess: () => queryClient.clear(),
  })
}

export function useResetPassword() {
  return useEndingEverySession<PasswordReset>(resetPassword)
}

export function useConfirmEmailChange() {
  return useMutation({ mutationFn: confirmEmailChange })
}

export function useUndoEmailChange() {
  return useEndingEverySession<EmailChangeUndo>(undoEmailChange)
}

/** `lostChange` names the request on the sign-in page if the session ends before it lands. */
export type EmailChangeRequest = EmailChange & { lostChange: string }

type OnFailed = Pick<GoogleConfirmation, "onFailed">

export function useChangeEmail({ onFailed }: OnFailed) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ password, newEmail }: EmailChangeRequest) => changeEmail({ password, newEmail }),
    meta: {
      lostChange: (request: EmailChangeRequest) => request.lostChange,
    },
    onError: onFailed,
    onSuccess: async () => queryClient.invalidateQueries({
      queryKey: profileKeys.me(),
    }),
  })
}

async function readSessionsBypassingCache(): Promise<Session[] | null> {
  return listSessions().catch(() => null)
}

type ChangedElsewhere = Pick<FormClosers, "onChangedElsewhere">

function useSignInWaysCallbacks({ onChangedElsewhere }: Partial<ChangedElsewhere>) {
  const queryClient = useQueryClient()
  return {
    onError: (error: Error) => {
      if (error instanceof ApiError && error.status === 409) {
        onChangedElsewhere?.(apiErrorCopy(error))
      }
    },
    onSettled: (_: unknown, error: Error | null) => {
      if (!(error instanceof SessionEndedError)) {
        void queryClient.invalidateQueries({
          queryKey: profileKeys.me(),
        })
      }
    },
  }
}

/** Resolves with the devices the change signed out, read from the sessions list before and after. */
async function endingOtherSessions(send: () => Promise<void>): Promise<EndedSessions> {
  const before = await readSessionsBypassingCache()
  await send()
  return endedSessions(before, await readSessionsBypassingCache())
}

// The default holds an offline submit until the connection returns, and Cancel waits for the reply.
const FAIL_WHEN_OFFLINE = { networkMode: "always" } as const

export function useChangePassword() {
  return useMutation({
    mutationFn: async (change: PasswordChange) => endingOtherSessions(async () => changePassword(change)),
    meta: {
      lostChange: () => "Change your password",
    },
    ...FAIL_WHEN_OFFLINE,
  })
}

export function useAddPassword({ onChangedElsewhere, onFailed }: ChangedElsewhere & OnFailed) {
  const { onError, onSettled } = useSignInWaysCallbacks({ onChangedElsewhere })
  return useMutation({
    mutationFn: async (first: FirstPassword) => endingOtherSessions(async () => addPassword(first)),
    meta: {
      lostChange: () => "Add a password",
    },
    ...FAIL_WHEN_OFFLINE,
    onError: (error) => {
      onError(error)
      onFailed(error)
    },
    onSettled,
  })
}

export function useUnlinkGoogle(changedElsewhere: ChangedElsewhere) {
  return useMutation({
    mutationFn: async (current: CurrentPassword) => endingOtherSessions(async () => unlinkGoogle(current)),
    meta: {
      lostChange: () => "Unlink Google",
    },
    ...FAIL_WHEN_OFFLINE,
    ...useSignInWaysCallbacks(changedElsewhere),
  })
}

/** Resolves with Google's URL. Open it from `mutate`'s own `onSuccess`, which doesn't run once the user has left the page. */
export function useLinkGoogle(changedElsewhere: ChangedElsewhere) {
  return useMutation({
    mutationFn: startGoogleLink,
    meta: {
      lostChange: () => "Link Google",
    },
    ...FAIL_WHEN_OFFLINE,
    ...useSignInWaysCallbacks(changedElsewhere),
  })
}

export function useConfirmWithGoogle(returnTo: GoogleReturnPlace, changedElsewhere: Partial<ChangedElsewhere>) {
  return useMutation({
    mutationFn: async () => startGoogleConfirmation(returnTo),
    ...FAIL_WHEN_OFFLINE,
    ...useSignInWaysCallbacks(changedElsewhere),
  })
}

export function useStartGoogleUndo() {
  return useMutation({
    mutationFn: startGoogleUndo,
    ...FAIL_WHEN_OFFLINE,
  })
}

export function useDeletionPreview() {
  return useQuery({
    queryKey: profileKeys.deletionPreview(),
    queryFn: async ({ signal }) => previewDeletion(signal),
    staleTime: 0,
  })
}

export function useRequestDeleteLink() {
  return useMutation({ mutationFn: requestDeleteLink })
}

export function usePreviewDeleteRequest() {
  return useMutation({ mutationFn: previewDeleteRequest })
}

export function useConfirmDeleteRequest() {
  return useEndingEverySession(confirmDeleteRequest)
}

export function useCancelDeletion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: cancelDeletion,
    meta: {
      lostChange: () => "Cancel your account deletion",
    },
    onSuccess: async () => {
      const { queryKey } = profileQueries.me()
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData(queryKey, profile => profile && { ...profile, deletionDate: null })
    },
  })
}

export function useLeaveLaneway({ onFailed }: OnFailed) {
  const leave = useLeaveSession()
  return useMutation({
    mutationFn: leaveLaneway,
    meta: {
      lostChange: () => "Leave Laneway",
    },
    onError: onFailed,
    onSuccess: () => leave("/left"),
  })
}

export function useSignOut() {
  const leave = useLeaveSession()
  return useMutation({
    mutationFn: async () => ignoringEndedSession(signOut),
    meta: { endsSession: true },
    onSuccess: () => leave("/signed-out"),
  })
}
