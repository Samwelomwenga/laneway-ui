import { addLostChanges } from "@/lib/auth/lost-changes"
import { signInHref } from "@/lib/auth/return-to"

let leaving = false

export function currentPath(): string {
  return location.pathname + location.search
}

export function handleSessionEnded(description: string | undefined, leave: (signIn: string) => void): void {
  if (description !== undefined) {
    addLostChanges([description])
  }
  if (leaving) {
    return
  }
  leaving = true
  leave(signInHref(currentPath()))
}

export function sessionStarted(): void {
  leaving = false
}
