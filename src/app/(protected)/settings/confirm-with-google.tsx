"use client"

import type { GoogleConfirmation } from "@/hooks/use-google-confirmation"
import type { FormClosers } from "@/types/auth"
import { useId } from "react"
import { FormOutcome } from "@/app/(protected)/settings/form-outcome"
import { googleButtonClassName, GoogleMark } from "@/components/auth/google-button"
import { Button } from "@/components/ui/button"
import { apiErrorCopy } from "@/hooks/use-api-error"
import { useConfirmWithGoogle } from "@/hooks/use-auth"
import { SessionEndedError } from "@/lib/api/errors"
import { rememberConfirmingFor } from "@/lib/auth/google-confirmation"
import { focusOnMount } from "@/lib/utils"

const RAN_OUT = "Your Google confirmation ran out. Confirm again to carry on."

type ConfirmWithGoogleFirstProps = Readonly<Partial<Pick<FormClosers, "onCancel" | "onChangedElsewhere">> & {
  confirmation: GoogleConfirmation
  why: string
  disabled?: boolean
  focusOnOpen?: boolean
}>

export function ConfirmWithGoogleFirst({ confirmation, why, disabled = false, focusOnOpen = false, onCancel, onChangedElsewhere }: ConfirmWithGoogleFirstProps) {
  const titleId = useId()
  const confirm = useConfirmWithGoogle(confirmation.returnTo, { onChangedElsewhere })
  const takesFocus = focusOnOpen || confirmation.cameBack || confirmation.status !== "none"
  const failure = confirm.error === null || confirm.error instanceof SessionEndedError
    ? null
    : apiErrorCopy(confirm.error)

  return (
    <div ref={takesFocus ? focusOnMount : undefined} tabIndex={-1} role="group" aria-labelledby={titleId} className="max-w-100 outline-none">
      <p id={titleId} className="text-heading">First, confirm it's you</p>
      <p className="mt-1 text-body text-muted-foreground">{why}</p>
      <FormOutcome notice={failure ?? (confirmation.status === "ranOut"
        ? RAN_OUT
        : null)}
      />
      <div className="mt-form-gap flex flex-wrap gap-2">
        <Button
          variant="secondary"
          className={googleButtonClassName}
          disabled={confirm.isPending || disabled}
          onClick={() => confirm.mutate(undefined, {
            onSuccess: ({ url }) => {
              rememberConfirmingFor(confirmation.action)
              location.assign(url)
            },
          })}
        >
          <GoogleMark />
          {confirm.isPending
            ? "Opening Google…"
            : "Confirm with Google"}
        </Button>
        {onCancel !== undefined && <Button variant="ghost" disabled={confirm.isPending} onClick={onCancel}>Cancel</Button>}
      </div>
    </div>
  )
}

export function ConfirmedWithGoogle() {
  return (
    <p ref={focusOnMount} tabIndex={-1} className="flex items-center gap-2 text-body text-success outline-none">
      <GoogleMark />
      Confirmed with Google. Finish within 5 minutes.
    </p>
  )
}
