const keptWhenWritesFail = new Map<string, Set<string>>()

const listeners = new Set<() => void>()

function storageKey(userId: string) {
  return `laneway:copy-jobs-seen:${userId}`
}

function stored(userId: string): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey(userId)) ?? "[]")
    return Array.isArray(parsed)
      ? parsed.filter(id => typeof id === "string")
      : []
  }
  catch {
    return []
  }
}

function store(userId: string, ids: ReadonlySet<string>) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify([...ids]))
  }
  catch {}
}

function notify() {
  for (const listener of listeners)
    listener()
}

function readSeen(userId: string): Set<string> {
  return new Set([
    ...stored(userId),
    ...(keptWhenWritesFail.get(userId) ?? []),
  ])
}

/** One string per set of ids, so `useSyncExternalStore` sees the same snapshot until the ids change. */
export function seenSnapshot(userId: string): string {
  return [
    ...readSeen(userId),
  ].sort((a, b) => a.localeCompare(b)).join(" ")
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
  const stillListed = new Set(listedJobIds)
  const seen = readSeen(userId)
  if (ids.every(id => seen.has(id)))
    return
  const next = new Set([
    ...[...seen].filter(id => stillListed.has(id)),
    ...ids,
  ])
  keptWhenWritesFail.set(userId, next)
  store(userId, next)
  notify()
}

export function forgetSeen(userId: string, id: string): void {
  const seen = readSeen(userId)
  if (!seen.delete(id))
    return
  keptWhenWritesFail.set(userId, seen)
  store(userId, seen)
  notify()
}
