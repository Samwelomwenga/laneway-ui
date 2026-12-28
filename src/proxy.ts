import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import { REFRESH_COOKIE } from "@/lib/api/cookie-names"
import { isPublicPath } from "@/lib/auth/public-paths"
import { safeReturnTo } from "@/lib/auth/return-to"
import { contentSecurityPolicy } from "@/lib/content-security-policy"
import { routePattern } from "@/lib/telemetry/route-pattern"
import { logServerError, standardMethod } from "@/lib/telemetry/server-log"

const SIGN_IN_PATH = "/sign-in"

const SIGNED_OUT_ONLY_PATHS: ReadonlySet<string> = new Set([SIGN_IN_PATH, "/sign-up"])

/** laneway-api's Google callback sends some errors to sign-in without knowing the browser has a session. */
function signedInTarget(query: URLSearchParams): string {
  const googleError = query.get("googleError")
  return googleError === null
    ? safeReturnTo(query.get("returnTo"))
    : `/?${new URLSearchParams({ googleError })}`
}

function route(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl
  const hasRefreshCookie = (request.cookies.get(REFRESH_COOKIE)?.value ?? "") !== ""

  if (!hasRefreshCookie && !isPublicPath(pathname)) {
    const signIn = new URL(SIGN_IN_PATH, request.url)
    signIn.searchParams.set("returnTo", pathname + search)
    return NextResponse.redirect(signIn)
  }

  // Every refresh 401 clears both cookies, so this can't bounce a signed-out user back to sign-in.
  if (hasRefreshCookie && SIGNED_OUT_ONLY_PATHS.has(pathname)) {
    return NextResponse.redirect(new URL(signedInTarget(request.nextUrl.searchParams), request.url))
  }

  return NextResponse.next()
}

/** `onRequestError` never sees a throw here, so the proxy logs its own. */
export function proxy(request: NextRequest): NextResponse {
  try {
    const response = route(request)
    // `next build` bakes `headers()` into the routes manifest, so a CSP there would pin the build's storage
    // origin. The proxy reads it from the running server's environment instead.
    response.headers.set("Content-Security-Policy", contentSecurityPolicy())
    return response
  }
  catch (error) {
    logServerError("ProxyFailed", error, {
      method: standardMethod(request.method),
      route: routePattern(request.nextUrl.pathname),
    })
    throw error
  }
}

export const config = {
  // A path with a dot counts as a static file, so no page path may contain one.
  matcher: ["/((?!_next/|api/health$|api/browser-errors$|api/v[0-9]+/|.*\\.[^/]+$).*)"],
}
