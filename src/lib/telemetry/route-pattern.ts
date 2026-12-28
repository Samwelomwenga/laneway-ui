const ROUTE_PATTERNS = [
  "/",
  "/api/browser-errors",
  "/api/health",
  "/check-your-email",
  "/confirm-email-change",
  "/delete-account",
  "/delete-account/confirm",
  "/forgot-password",
  "/left",
  "/privacy",
  "/privacy/[version]",
  "/reset-password",
  "/settings",
  "/settings/appearance",
  "/settings/email",
  "/settings/leave",
  "/settings/password",
  "/settings/profile",
  "/settings/sessions",
  "/sign-in",
  "/sign-up",
  "/sign-up/google",
  "/signed-out",
  "/specimen",
  "/specimen/board",
  "/specimen/board/empty",
  "/specimen/board/observer",
  "/specimen/edges/error",
  "/specimen/edges/not-found",
  "/specimen/edges/offline",
  "/terms",
  "/terms/[version]",
  "/undo-email-change",
  "/unsubscribe-invites",
  "/verify-email",
  "/w/[workspaceId]",
  "/w/[workspaceId]/b/[boardId]",
  "/w/[workspaceId]/b/[boardId]/c/[cardId]",
  "/w/[workspaceId]/settings",
  "/w/[workspaceId]/settings/activity",
  "/w/[workspaceId]/settings/delete",
  "/w/[workspaceId]/settings/general",
  "/w/[workspaceId]/settings/invites",
  "/w/[workspaceId]/settings/leave",
  "/w/[workspaceId]/settings/members",
] as const

export type RoutePattern = (typeof ROUTE_PATTERNS)[number] | "unmatched"

function segmentsOf(pathname: string): string[] {
  return pathname.split("/").filter(segment => segment !== "")
}

const isParam = (segment: string) => segment.startsWith("[")

const BY_STATIC_FIRST = ROUTE_PATTERNS
  .map(pattern => ({
    pattern,
    segments: segmentsOf(pattern),
  }))
  .toSorted((a, b) => a.segments.filter(isParam).length - b.segments.filter(isParam).length)

export function routePattern(pathname: string): RoutePattern {
  if (!pathname.startsWith("/")) {
    return "unmatched"
  }
  const segments = segmentsOf(pathname)
  const match = BY_STATIC_FIRST.find(route =>
    route.segments.length === segments.length
    && route.segments.every((segment, index) => isParam(segment) || segment === segments[index]))
  return match?.pattern ?? "unmatched"
}
