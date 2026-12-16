import type { NextConfig } from "next"
import { withCn } from "cn/next"
import { optionalEnv, requireEnv } from "./src/lib/env"

function contentSecurityPolicy() {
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

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: true,
  reactCompiler: true,
  async rewrites() {
    // In production the Cloudflare tunnel sends `/api/v1/*` to laneway-api, and this rewrite does the
    // same locally and in E2E. `next build` bakes rewrites into the routes manifest, and a production
    // build never sets the variable, so production gets no rewrite.
    const apiUrl = optionalEnv("LANEWAY_API_URL")
    return apiUrl === undefined
      ? []
      : [
          { source: "/api/v1/:path*", destination: `${apiUrl}/api/v1/:path*` },
        ]
  },
  async headers() {
    return [
      {
        source: "/((?!api/v[0-9]+/).*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy(),
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          // Keeps a real `Origin` on every write, which laneway-api's `CsrfCheck` reads. A link's token
          // rides in the fragment, which never enters a Referer, so token pages need nothing stricter.
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ]
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
}

export default withCn(nextConfig, {
  css: "src/app/globals.css",
  full: true,
  out: "src/lib/cn-tables.ts",
})
