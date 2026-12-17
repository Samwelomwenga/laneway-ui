import { contentSecurityPolicy } from "@/lib/content-security-policy"
import { optionalEnv } from "@/lib/env"

export function register(): void {
  if (optionalEnv("NEXT_RUNTIME") !== "nodejs") {
    return
  }
  try {
    contentSecurityPolicy()
  }
  catch (error) {
    // Next catches a throw from `register()` and keeps serving every request a 500.
    console.error(error)
    process.exit(1)
  }
}
