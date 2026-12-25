import { useMutation } from "@tanstack/react-query"
import { acceptTerms } from "@/lib/api/terms"
import { openTermsGate } from "@/lib/auth/terms-gate"

export function useAcceptTerms() {
  return useMutation({
    mutationFn: acceptTerms,
    onSuccess: openTermsGate,
  })
}
