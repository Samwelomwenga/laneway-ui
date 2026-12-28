import { requireEnv } from "@/lib/env"

const PUBLIC_PATHS: ReadonlySet<string> = new Set([
  "/sign-in",
  "/sign-up",
  "/sign-up/google",
  "/forgot-password",
  "/check-your-email",
  "/verify-email",
  "/reset-password",
  "/confirm-email-change",
  "/undo-email-change",
  "/unsubscribe-invites",
  "/delete-account",
  "/delete-account/confirm",
  "/signed-out",
  "/left",
])

const PUBLIC_SECTIONS = ["/terms", "/privacy"]

const DEV_ONLY_SECTIONS = ["/specimen", "/prototype"]

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.has(pathname)
    || inSection(PUBLIC_SECTIONS, pathname)
    || (isDevelopment() && inSection(DEV_ONLY_SECTIONS, pathname))
}

function isDevelopment(): boolean {
  return requireEnv("NODE_ENV") === "development"
}

function inSection(sections: readonly string[], pathname: string): boolean {
  return sections.some(section => pathname === section || pathname.startsWith(`${section}/`))
}
