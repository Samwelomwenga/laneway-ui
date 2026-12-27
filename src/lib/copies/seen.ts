const STORAGE_KEY = "laneway:copy-jobs-seen"

const listeners = new Set<() => void>()

/** Sorted ids joined by spaces, so `useSyncExternalStore` sees the same snapshot until the ids change. */
export function seenSnapshot(): string {
  return localStorage.getItem(STORAGE_KEY) ?? ""
}

export function idsOf(snapshot: string): Set<string> {
  return new Set(snapshot.split(" ").filter(id => id !== ""))
}

function readSeen(): Set<string> {
  return idsOf(seenSnapshot())
}

function notify() {
  for (const listener of listeners)
    listener()
}

function writeSeen(ids: ReadonlySet<string>) {
  localStorage.setItem(STORAGE_KEY, [...ids].sort((a, b) => a.localeCompare(b)).join(" "))
  notify()
}

export function subscribeSeen(listener: () => void): () => void {
  listeners.add(listener)
  addEventListener("storage", listener)
  return () => {
    listeners.delete(listener)
    removeEventListener("storage", listener)
  }
}

export function markSeen(ids: readonly string[], listedJobIds: readonly string[]): void {
  const seen = readSeen()
  if (ids.every(id => seen.has(id)))
    return
  const stillListed = new Set(listedJobIds)
  writeSeen(new Set([
    ...[...seen].filter(id => stillListed.has(id)),
    ...ids,
  ]))
}

export function forgetSeen(id: string): void {
  const seen = readSeen()
  if (seen.delete(id))
    writeSeen(seen)
}

export function forgetAllSeen(): void {
  localStorage.removeItem(STORAGE_KEY)
  notify()
}
