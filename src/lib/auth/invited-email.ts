const STORAGE_KEY = "lnw:invited-email"

export function rememberInvitedEmail(email: string): void {
  sessionStorage.setItem(STORAGE_KEY, email)
}

export function rememberedInvitedEmail(): string | null {
  return sessionStorage.getItem(STORAGE_KEY)
}

export function forgetInvitedEmail(): void {
  sessionStorage.removeItem(STORAGE_KEY)
}
