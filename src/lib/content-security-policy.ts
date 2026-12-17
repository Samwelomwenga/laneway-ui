import { requireEnv } from "@/lib/env"

export function contentSecurityPolicy(): string {
  // React's development build calls eval to rebuild server stack traces in the browser.
  const scriptSrc = requireEnv("NODE_ENV") === "development"
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    : "script-src 'self' 'unsafe-inline'"
  const storageOrigin = requireEnv("LANEWAY_STORAGE_ORIGIN")

  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    // Attachment content answers with a redirect to a signed URL on the storage host.
    `img-src 'self' data: blob: ${storageOrigin}`,
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    // Chrome would upgrade laneway-api's local http storage redirect to https, which nothing serves.
    ...(storageOrigin.startsWith("http://")
      ? []
      : ["upgrade-insecure-requests"]),
  ].join("; ")
}
