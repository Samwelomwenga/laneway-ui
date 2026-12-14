const listeners = new Set<() => void>()

function storageKey(userId: string) {
  return `laneway:copy-jobs-seen:${userId}`
}

/** Sorted ids joined by spaces, so `useSyncExternalStore` sees the same snapshot until the ids change. */
export function seenSnapshot(userId: string): string {
  return localStorage.getItem(storageKey(userId)) ?? ""
}

export function idsOf(snapshot: string): Set<string> {
  return new Set(snapshot.split(" ").filter(id => id !== ""))
}

function readSeen(userId: string): Set<string> {
  return idsOf(seenSnapshot(userId))
}

function writeSeen(userId: string, ids: ReadonlySet<string>) {
  localStorage.setItem(storageKey(userId), [...ids].sort((a, b) => a.localeCompare(b)).join(" "))
  for (const listener of listeners)
    listener()
}

export function subscribeSeen(listener: () => void): () => void {
  listeners.add(listener)
  addEventListener("storage", listener)
  return () => {
    listeners.delete(listener)
    removeEventListener("storage", listener)
  }
}

export function markSeen(userId: string, ids: readonly string[], listedJobIds: readonly string[]): void {
  const seen = readSeen(userId)
  if (ids.every(id => seen.has(id)))
    return
  const stillListed = new Set(listedJobIds)
  writeSeen(userId, new Set([
    ...[...seen].filter(id => stillListed.has(id)),
    ...ids,
  ]))
}

export function forgetSeen(userId: string, id: string): void {
  const seen = readSeen(userId)
  if (seen.delete(id))
    writeSeen(userId, seen)
}
