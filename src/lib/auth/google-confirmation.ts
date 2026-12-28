import type { GoogleConfirmedAction } from "@/types/auth"

const STORAGE_KEY = "lnw:google-confirm-for"

/** laneway-api returns the browser to a screen, and two forms on that screen can ask for a confirmation. */
export function rememberConfirmingFor(action: GoogleConfirmedAction): void {
  sessionStorage.setItem(STORAGE_KEY, action)
}

export function confirmingFor(): string | null {
  return sessionStorage.getItem(STORAGE_KEY)
}

export function forgetConfirmingFor(): void {
  sessionStorage.removeItem(STORAGE_KEY)
}
