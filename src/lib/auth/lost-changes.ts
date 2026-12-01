import { signInHref } from "@/lib/auth/return-to"

const STORAGE_KEY = "lnw:lost-changes"

const MAX_AGE_MS = 10 * 60_000

type LostChange = { description: string, at: number }

type Router = { replace: (href: string) => void }

export function addLostChanges(descriptions: readonly string[]): void {
  const at = Date.now()
  const entries = [
    ...storedEntries(),
    ...descriptions.map(description => ({ description, at })),
  ]
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
}

export function recordLostChanges(descriptions: readonly string[], returnTo: string, router: Router): void {
  addLostChanges(descriptions)
  router.replace(signInHref(returnTo))
}

export function readLostChanges(): string[] {
  const oldest = Date.now() - MAX_AGE_MS
  return storedEntries().filter(entry => entry.at >= oldest).map(entry => entry.description)
}

export function forgetLostChanges(): void {
  sessionStorage.removeItem(STORAGE_KEY)
}

function storedEntries(): LostChange[] {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]")
    return Array.isArray(parsed)
      ? parsed.filter(isLostChange)
      : []
  }
  catch {
    return []
  }
}

function isLostChange(value: unknown): value is LostChange {
  return typeof value === "object"
    && value !== null
    && typeof (value as LostChange).description === "string"
    && typeof (value as LostChange).at === "number"
}
