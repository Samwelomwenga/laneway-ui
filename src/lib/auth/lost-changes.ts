import { signInHref } from "@/lib/auth/return-to"

const STORAGE_KEY = "lnw:lost-changes"

const MAX_AGE_MS = 10 * 60_000

type LostChange = { description: string, at: number }

type StoredLostChanges = { ownerId: string, changes: LostChange[] }

type Router = { replace: (href: string) => void }

export function addLostChanges(ownerId: string, descriptions: readonly string[]): void {
  const at = Date.now()
  const stored = storedLostChanges()
  const earlier = stored?.ownerId === ownerId
    ? stored.changes
    : []
  const next: StoredLostChanges = {
    ownerId,
    changes: [
      ...earlier,
      ...descriptions.map(description => ({ description, at })),
    ],
  }
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
}

export function recordLostChanges(ownerId: string | undefined, descriptions: readonly string[], returnTo: string, router: Router): void {
  if (ownerId !== undefined) {
    addLostChanges(ownerId, descriptions)
  }
  router.replace(signInHref(returnTo))
}

export function readLostChanges(userId: string): string[] {
  const stored = storedLostChanges()
  if (stored?.ownerId !== userId) {
    return []
  }
  const oldest = Date.now() - MAX_AGE_MS
  return stored.changes.filter(change => change.at >= oldest).map(change => change.description)
}

export function forgetLostChanges(): void {
  sessionStorage.removeItem(STORAGE_KEY)
}

export type LostChangesNotice = { heading: string, descriptions: string[] }

export function lostChangesNotice(descriptions: readonly string[]): LostChangesNotice | null {
  const unique = [
    ...new Set(descriptions),
  ]
  if (unique.length === 0) {
    return null
  }
  return {
    heading: unique.length === 1
      ? "This change didn't save:"
      : "These changes didn't save:",
    descriptions: unique,
  }
}

function storedLostChanges(): StoredLostChanges | null {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null")
    return isStoredLostChanges(parsed)
      ? {
          ownerId: parsed.ownerId,
          changes: parsed.changes.filter(isLostChange),
        }
      : null
  }
  catch {
    return null
  }
}

function isStoredLostChanges(value: unknown): value is StoredLostChanges {
  return typeof value === "object"
    && value !== null
    && typeof (value as StoredLostChanges).ownerId === "string"
    && Array.isArray((value as StoredLostChanges).changes)
}

function isLostChange(value: unknown): value is LostChange {
  return typeof value === "object"
    && value !== null
    && typeof (value as LostChange).description === "string"
    && typeof (value as LostChange).at === "number"
}
