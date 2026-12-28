const STORAGE_KEY = "lnw:google-started"

export function rememberGoogleStart(): void {
  sessionStorage.setItem(STORAGE_KEY, "1")
}

export function startedAtGoogle(): boolean {
  return sessionStorage.getItem(STORAGE_KEY) !== null
}

export function forgetGoogleStart(): void {
  sessionStorage.removeItem(STORAGE_KEY)
}
