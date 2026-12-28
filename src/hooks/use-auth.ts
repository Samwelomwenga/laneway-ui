import type { EmailChange, EmailChangeUndo, GoogleSignUpPrefill, NewUser, PasswordChange, PasswordReset, Session } from "@/types/api/auth"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { ignoringEndedSession, useLeaveSession } from "@/hooks/use-leave-session"
import { profileQueries } from "@/hooks/use-profile"
import { suggestUsername } from "@/hooks/use-username"
import {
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
  requestDeleteLink,
  resendVerification,
  resetPassword,
  signIn,
  signOut,
  signUp,
  undoEmailChange,
  verifyEmail,
} from "@/lib/api/auth"
import { listSessions } from "@/lib/api/sessions"
import { postAuthMessage } from "@/lib/auth/broadcast"
import { endBrowserSession } from "@/lib/auth/browser-state"
import { forgetInvitedEmail } from "@/lib/auth/invited-email"
import { forgetPendingSignUp, rememberPendingSignUp } from "@/lib/auth/pending-sign-up"
import { safeReturnTo } from "@/lib/auth/return-to"
import { googleSignUpKeys, profileKeys } from "@/lib/queries/keys"
import { endedSessions } from "@/lib/sessions"

/** Loads a new document, because Next keeps the last user's pages mounted, with what they typed, across a client-side navigation. */
function useEnterSession(): (path: string) => void {
  const queryClient = useQueryClient()
  return (path) => {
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
  const enter = useEnterSession()
  return useMutation({
    mutationFn: finishGoogleSignUp,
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

export function useChangeEmail() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ password, newEmail }: EmailChangeRequest) => changeEmail({ password, newEmail }),
    meta: {
      lostChange: (request: EmailChangeRequest) => request.lostChange,
    },
    onSuccess: async () => queryClient.invalidateQueries({
      queryKey: profileKeys.me(),
    }),
  })
}

async function readSessionsBypassingCache(): Promise<Session[] | null> {
  return listSessions().catch(() => null)
}

/** Resolves with the devices the change signed out, read from the sessions list before and after. */
export function useChangePassword() {
  return useMutation({
    mutationFn: async (change: PasswordChange) => {
      const before = await readSessionsBypassingCache()
      await changePassword(change)
      return endedSessions(before, await readSessionsBypassingCache())
    },
    meta: {
      lostChange: () => "Change your password",
    },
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

export function useLeaveLaneway() {
  const leave = useLeaveSession()
  return useMutation({
    mutationFn: leaveLaneway,
    meta: {
      lostChange: () => "Leave Laneway",
    },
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
