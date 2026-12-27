import { addLostChanges } from "@/lib/auth/lost-changes"
import { signInHref } from "@/lib/auth/return-to"

type EndedSession = { ownerId: string | undefined }

let endedSession: EndedSession | null = null

export function currentPath(): string {
  return location.pathname + location.search
}

export function handleSessionEnded(ownerId: string | undefined, leave: (signIn: string) => void): void {
  if (endedSession !== null) {
    return
  }
  endedSession = { ownerId }
  leave(signInHref(currentPath()))
}

export function recordLostChange(description: string): void {
  if (endedSession?.ownerId !== undefined) {
    addLostChanges(endedSession.ownerId, [description])
  }
}

export function sessionStarted(): void {
  endedSession = null
}
