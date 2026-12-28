"use client"

import type { GoogleReturnPlace } from "@/types/api/auth"
import type { GoogleConfirmedAction, ProofKind } from "@/types/auth"
import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { NO_GOOGLE_RETURN, useGoogleReturn } from "@/hooks/use-google-return"
import { useHasPassword } from "@/hooks/use-profile"
import { ApiError, ExportDroppedError, needsPassword } from "@/lib/api/errors"
import { confirmingFor, rememberConfirmingFor } from "@/lib/auth/google-confirmation"
import { profileKeys } from "@/lib/queries/keys"

type Ended = { visit: number, status: "ranOut" | "spent" }

export type GoogleConfirmation = ReturnType<typeof useGoogleConfirmation>

/** laneway-api takes a confirmation once, within 5 minutes, and only from a user with no password. */
export function useGoogleConfirmation(returnTo: GoogleReturnPlace, action: GoogleConfirmedAction) {
  const queryClient = useQueryClient()
  const proof: ProofKind = useHasPassword()
    ? "password"
    : "google"
  const { visit, googleReturn: latest } = useGoogleReturn()
  const [askedFor] = useState(confirmingFor)
  const [ended, setEnded] = useState<Ended | null>(null)

  const googleReturn = askedFor === null || askedFor === action
    ? latest
    : NO_GOOGLE_RETURN
  const unspent = googleReturn.confirmed
    ? "live"
    : "none"
  const status = ended?.visit === visit
    ? ended.status
    : unspent

  return {
    returnTo,
    proof,
    googleReturn,
    status,
    isAsking: proof === "google" && status !== "live",
    cameBack: proof === "google" && (googleReturn.confirmed || googleReturn.error !== null),
    rememberAsking: () => rememberConfirmingFor(action),
    spend: () => setEnded({ visit, status: "spent" }),
    onFailed: (error: Error) => {
      const mayBeSpent = error instanceof ExportDroppedError || error.name === "AbortError"
      if (mayBeSpent) {
        setEnded({ visit, status: "spent" })
      }
      if (error instanceof ApiError && error.hasCode("requiresGoogleConfirmation")) {
        setEnded({ visit, status: "ranOut" })
      }
      if (needsPassword(error)) {
        void queryClient.invalidateQueries({
          queryKey: profileKeys.me(),
        })
      }
    },
  }
}
