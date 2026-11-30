/** laneway-api's `SessionDto`, from `GET /api/v1/auth/sessions`. */
export type Session = {
  id: string
  createdAt: string
  lastUsedAt: string
  expiresAt: string
  userAgent: string
  current: boolean
}

export function signedOutSessions(before: readonly Session[], after: readonly Session[]): Session[] {
  const stillSignedIn = new Set(after.map(session => session.id))
  return before.filter(session => !session.current && !stillSignedIn.has(session.id))
}
