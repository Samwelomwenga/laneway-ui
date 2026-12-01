import { apiClient } from "@/lib/api/client"

const NO_REFRESH = { refresh: false } as const

type UsernameAvailability = { available: boolean }

export type Credentials = { email: string, password: string }

export type NewUser = {
  firstName: string
  lastName: string
  username: string
  email: string
  password: string
  language: string
  timeZone: string
}

export type PasswordReset = { token: string, newPassword: string }

export type EmailChangeUndo = { token: string, recentPassword: string, newPassword: string }

export type EmailChange = { password: string, newEmail: string }

export type PasswordChange = { currentPassword: string, newPassword: string }

export async function usernameAvailable(name: string, { signal }: { signal?: AbortSignal } = {}): Promise<boolean> {
  const reply = await apiClient.get<UsernameAvailability>("/auth/username-available", {
    params: { username: name },
    signal,
    ...NO_REFRESH,
  })
  return reply.available
}

export async function signIn(credentials: Credentials): Promise<void> {
  await apiClient.post("/auth/sign-in", credentials, NO_REFRESH)
}

export async function signUp(user: NewUser): Promise<void> {
  await apiClient.post("/auth/sign-up", user, NO_REFRESH)
}

export async function forgotPassword(email: string): Promise<void> {
  await apiClient.post("/auth/forgot-password", { email }, NO_REFRESH)
}

export async function resendVerification(email: string): Promise<void> {
  await apiClient.post("/auth/resend-verification", { email }, NO_REFRESH)
}

/** Signs the user in on this device. */
export async function verifyEmail({ token }: { token: string }): Promise<void> {
  await apiClient.post("/auth/verify-email", { token }, NO_REFRESH)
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

export async function changeEmail(change: EmailChange): Promise<void> {
  await apiClient.post("/auth/change-email", change)
}

export async function changePassword(change: PasswordChange): Promise<void> {
  await apiClient.post("/auth/change-password", change)
}

/** Deletes the user and clears this device's cookies. */
export async function leaveLaneway({ password }: { password: string }): Promise<void> {
  await apiClient.post("/auth/delete-user", { password })
}

export async function signOut(): Promise<void> {
  await apiClient.post("/auth/sign-out")
}
