import { contentSecurityPolicy } from "@/lib/content-security-policy"
import { optionalEnv } from "@/lib/env"

export function register(): void {
  if (optionalEnv("NEXT_RUNTIME") === "nodejs") {
    contentSecurityPolicy()
  }
}
