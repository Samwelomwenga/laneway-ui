import { forgetKick, postAuthMessage } from "@/lib/auth/broadcast"
import { forgetGoogleStart, startedAtGoogle } from "@/lib/auth/google-start"
import { forgetInvitedEmail } from "@/lib/auth/invited-email"
import { addLostChanges } from "@/lib/auth/lost-changes"
import { forgetPendingSignUp } from "@/lib/auth/pending-sign-up"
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

/** A Google sign-in comes back as a redirect, so no other code of ours sees that session start. */
export function signedInPageLoaded(): void {
  endedSession = null
  forgetInvitedEmail()
  forgetPendingSignUp()
  forgetKick()
  if (startedAtGoogle()) {
    forgetGoogleStart()
    postAuthMessage({ type: "signed-in" })
  }
}
