import type { NewUser } from "@/types/api/auth"
import { TERMS_VERSION } from "@/lib/legal/versions"

export function signUpDetails(): Pick<NewUser, "language" | "timeZone" | "termsVersion"> {
  return {
    language: navigator.language,
    timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
    termsVersion: TERMS_VERSION,
  }
}
