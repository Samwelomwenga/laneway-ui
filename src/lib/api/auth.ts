import type { Credentials, CurrentPassword, DeletionPreview, EmailChange, EmailChangeUndo, FirstPassword, GoogleReturnPlace, GoogleSignUpPrefill, GoogleUrl, NewGoogleUser, NewUser, PasswordChange, PasswordReset, ProofOfUser } from "@/types/api/auth"
import { apiClient } from "@/lib/api/client"

const NO_REFRESH = { refresh: false } as const

type UsernameAvailability = { available: boolean }

export async function usernameAvailable(name: string, { signal }: { signal?: AbortSignal } = {}): Promise<boolean> {
  const reply = await apiClient.get<UsernameAvailability>("/auth/username-available", {
    params: { username: name },
    signal,
    ...NO_REFRESH,
  })
  return reply.available
}

export async function signIn(credentials: Credentials): Promise<void> {
  await apiClient.startSession("/auth/sign-in", credentials)
}

export async function signUp(user: NewUser): Promise<void> {
  await apiClient.post("/auth/sign-up", user, NO_REFRESH)
}

/** Reads the sign-up that laneway-api keeps in a cookie for 30 minutes after Google. */
export async function getGoogleSignUp(signal?: AbortSignal): Promise<GoogleSignUpPrefill> {
  return apiClient.get("/auth/google/sign-up", { signal, ...NO_REFRESH })
}

export async function finishGoogleSignUp(user: NewGoogleUser): Promise<{ signedIn: boolean }> {
  return apiClient.startSession("/auth/google/sign-up", user)
}

export async function forgotPassword(email: string): Promise<void> {
  await apiClient.post("/auth/forgot-password", { email }, NO_REFRESH)
}

export async function resendVerification(email: string): Promise<void> {
  await apiClient.post("/auth/resend-verification", { email }, NO_REFRESH)
}

/** Signs the user in on this device. */
export async function verifyEmail({ token }: { token: string }): Promise<void> {
  await apiClient.startSession("/auth/verify-email", { token })
}

export async function resetPassword(reset: PasswordReset): Promise<void> {
  await apiClient.post("/auth/reset-password", reset, NO_REFRESH)
}

export async function confirmEmailChange({ token }: { token: string }): Promise<void> {
  await apiClient.post("/auth/confirm-email-change", { token }, NO_REFRESH)
}

export async function undoEmailChange(undo: EmailChangeUndo): Promise<void> {
  await apiClient.post("/auth/undo-email-change", undo, NO_REFRESH)
}

/** Refuses a dead link or a taken address before it returns Google's URL. */
export async function startGoogleUndo({ token }: { token: string }): Promise<GoogleUrl> {
  return apiClient.post("/auth/google/undo-email-change", { token }, NO_REFRESH)
}

export async function changeEmail(change: EmailChange): Promise<void> {
  await apiClient.post("/auth/change-email", change)
}

export async function changePassword(change: PasswordChange): Promise<void> {
  await apiClient.post("/auth/change-password", change)
}

/** For a user with no password. Needs a Google confirmation under 5 minutes old, and spends it on success. */
export async function addPassword(first: FirstPassword): Promise<void> {
  await apiClient.post("/auth/add-password", first)
}

export async function startGoogleConfirmation(returnTo: GoogleReturnPlace): Promise<GoogleUrl> {
  return apiClient.post("/auth/google/confirm", { returnTo })
}

export async function startGoogleLink(current: CurrentPassword): Promise<GoogleUrl> {
  return apiClient.post("/auth/google/link", current)
}

export async function unlinkGoogle(current: CurrentPassword): Promise<void> {
  await apiClient.post("/auth/google/unlink", current)
}

export async function previewDeletion(signal?: AbortSignal): Promise<DeletionPreview> {
  return apiClient.get("/auth/deletion-preview", { signal })
}

export async function requestDeleteLink(email: string): Promise<void> {
  await apiClient.post("/auth/delete-request", { email }, NO_REFRESH)
}

/** Leaves the link usable. */
export async function previewDeleteRequest({ token }: { token: string }): Promise<DeletionPreview> {
  return apiClient.post("/auth/delete-request/preview", { token }, NO_REFRESH)
}

/** Starts the user's pending deletion and ends every session, but leaves this device's cookies. */
export async function confirmDeleteRequest({ token }: { token: string }): Promise<void> {
  await apiClient.post("/auth/delete-request/confirm", { token }, NO_REFRESH)
}

/** Starts the user's pending deletion, ends every session, and clears this device's cookies. */
export async function leaveLaneway({ password }: ProofOfUser): Promise<void> {
  await apiClient.post("/auth/delete-user", { password })
}

export async function cancelDeletion(): Promise<void> {
  await apiClient.post("/auth/cancel-deletion")
}

/** laneway-api answers 401 and clears both cookies if the session has ended. */
export async function refreshSession(): Promise<void> {
  await apiClient.refreshSession()
}

export async function signOut(): Promise<void> {
  await apiClient.post("/auth/sign-out")
}
