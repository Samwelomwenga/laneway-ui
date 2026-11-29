import type { SignOutReason } from "@/lib/auth/broadcast"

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

export type SignInNoticeCopy = {
  reason: SignOutReason
  title: string
  body: string
  lost: { heading: string, descriptions: string[] } | null
}

type NoticeSources = {
  sessionEnded: boolean
  kicked: SignOutReason | null
  lost: string[]
}

export function signInNotice(sources: NoticeSources): SignInNoticeCopy | null {
  const reason = noticeReason(sources)
  if (reason === null) {
    return null
  }
  const lost = [
    ...new Set(sources.lost),
  ]
  return {
    reason,
    ...COPY[reason],
    lost: lost.length === 0
      ? null
      : {
          heading: lost.length === 1
            ? "This change didn't save:"
            : "These changes didn't save:",
          descriptions: lost,
        },
  }
}

function noticeReason({ sessionEnded, kicked, lost }: NoticeSources): SignOutReason | null {
  if (sessionEnded || kicked === "ended") {
    return "ended"
  }
  if (kicked === "signed-out" || lost.length > 0) {
    return "signed-out"
  }
  return null
}
