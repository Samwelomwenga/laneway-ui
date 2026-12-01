import type { Session } from "@/types/api/auth"
import { describeUserAgent } from "@/lib/user-agent"

type EndedSession = { id: string, device: string }

export type EndedSessions = { known: true, sessions: EndedSession[] } | { known: false }

export function endedSessions(before: readonly Session[] | null, after: readonly Session[] | null): EndedSessions {
  if (before === null || after === null) {
    return { known: false }
  }
  const sessions = signedOutSessions(before, after).map(session => ({
    id: session.id,
    device: describeUserAgent(session.userAgent),
  }))
  return { known: true, sessions }
}

export function signedOutSessions(before: readonly Session[], after: readonly Session[]): Session[] {
  const stillSignedIn = new Set(after.map(session => session.id))
  return before.filter(session => !session.current && !stillSignedIn.has(session.id))
}
