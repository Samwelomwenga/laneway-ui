const STORAGE_KEY = "lnw:pending-signup"

export function rememberPendingSignUp(email: string): void {
  sessionStorage.setItem(STORAGE_KEY, email)
}

export function pendingSignUpEmail(): string | null {
  const email = sessionStorage.getItem(STORAGE_KEY) ?? ""
  return email === ""
    ? null
    : email
}

export function forgetPendingSignUp(): void {
  sessionStorage.removeItem(STORAGE_KEY)
}
