const KICKED_KEY = "lnw:kicked"

const SIGN_OUT_REASONS = ["signed-out", "ended"] as const

export type SignOutReason = typeof SIGN_OUT_REASONS[number]

type AuthMessage
  = | { type: "signed-out", reason: SignOutReason }
    | { type: "signed-in" }

let tabChannel: BroadcastChannel | undefined

/** A channel never hears its own posts, so one per tab keeps a tab that signs out from kicking itself. */
function authChannel(): BroadcastChannel {
  tabChannel ??= new BroadcastChannel("lnw:auth")
  return tabChannel
}

/**
 * Sent once laneway-api has accepted the auth change and before this tab navigates, so other tabs follow it.
 */
export function postAuthMessage(message: AuthMessage): void {
  authChannel().postMessage(message)
}

export function subscribeToAuthMessages(onMessage: (message: AuthMessage) => void): () => void {
  const listener = (event: MessageEvent<unknown>) => {
    if (isAuthMessage(event.data)) {
      onMessage(event.data)
    }
  }
  authChannel().addEventListener("message", listener)
  return () => authChannel().removeEventListener("message", listener)
}

/**
 * The sign-in page reads this to show a notice in a tab another tab signed out. `ended` wins over a
 * later `signed-out`, because the refresh 401 that ends a session also clears the refresh cookie,
 * and the tab's next refresh then answers `missingRefreshCookie`. It survives sign-out because the
 * sign-in page reads it after the session ends, and holds only the reason.
 */
export function rememberKick(reason: SignOutReason): void {
  if (reason === "signed-out" && sessionStorage.getItem(KICKED_KEY) === "ended") {
    return
  }
  sessionStorage.setItem(KICKED_KEY, reason)
}

function isAuthMessage(data: unknown): data is AuthMessage {
  if (typeof data !== "object" || data === null) {
    return false
  }
  const { type, reason } = data as { type?: unknown, reason?: unknown }
  return type === "signed-in" || (type === "signed-out" && SIGN_OUT_REASONS.includes(reason as SignOutReason))
}

export function forgetKick(): void {
  sessionStorage.removeItem(KICKED_KEY)
}

export function readKick(): SignOutReason | null {
  const reason = sessionStorage.getItem(KICKED_KEY)
  return SIGN_OUT_REASONS.find(known => known === reason) ?? null
}
