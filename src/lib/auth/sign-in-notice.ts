import type { SignOutReason } from "@/lib/auth/broadcast"
import type { SignInNoticeCopy } from "@/types/auth"

const COPY = {
  "ended": {
    title: "Your session ended.",
    body: "That happens after you sign out everywhere, change or reset your password, or leave this device unused for a week. If none of that was you, change your password after you sign in.",
  },
  "signed-out": {
    title: "You're signed out.",
    body: "You signed out in another tab, or it's been 30 days since you signed in on this device.",
  },
} as const

export function signInNotice(kicked: SignOutReason | null): SignInNoticeCopy | null {
  if (kicked === null) {
    return null
  }
  return { reason: kicked, ...COPY[kicked] }
}
