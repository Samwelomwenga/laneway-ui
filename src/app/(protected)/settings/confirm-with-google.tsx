"use client"

import type { GoogleReturnPlace } from "@/types/api/auth"
import type { FormClosers } from "@/types/auth"
import { FormOutcome } from "@/app/(protected)/settings/form-outcome"
import { googleButtonClassName, GoogleMark } from "@/components/auth/google-button"
import { Button } from "@/components/ui/button"
import { apiErrorCopy } from "@/hooks/use-api-error"
import { useConfirmWithGoogle } from "@/hooks/use-auth"
import { SessionEndedError } from "@/lib/api/errors"
import { focusOnMount } from "@/lib/utils"

const RAN_OUT = "Your Google confirmation ran out. Confirm again to carry on."

type ConfirmWithGoogleFirstProps = Readonly<Pick<FormClosers, "onCancel" | "onChangedElsewhere"> & {
  why: string
  ranOut: boolean
  returnTo: GoogleReturnPlace
}>

export function ConfirmWithGoogleFirst({ why, ranOut, returnTo, onCancel, onChangedElsewhere }: ConfirmWithGoogleFirstProps) {
  const confirm = useConfirmWithGoogle(returnTo, { onChangedElsewhere })
  const failure = confirm.error === null || confirm.error instanceof SessionEndedError
    ? null
    : apiErrorCopy(confirm.error)

  return (
    <div ref={focusOnMount} tabIndex={-1} role="group" aria-labelledby="confirm-with-google" className="max-w-100 outline-none">
      <h4 id="confirm-with-google" className="text-heading">First, confirm it's you</h4>
      <p className="mt-1 text-body text-muted-foreground">{why}</p>
      <FormOutcome notice={failure ?? (ranOut ? RAN_OUT : null)} />
      <div className="mt-form-gap flex flex-wrap gap-2">
        <Button
          variant="secondary"
          className={googleButtonClassName}
          disabled={confirm.isPending}
          onClick={() => confirm.mutate(undefined, {
            onSuccess: ({ url }) => location.assign(url),
          })}
        >
          <GoogleMark />
          {confirm.isPending
            ? "Opening Google…"
            : "Confirm with Google"}
        </Button>
        <Button variant="ghost" disabled={confirm.isPending} onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  )
}

export function ConfirmedWithGoogle() {
  return (
    <p className="flex items-center gap-2 text-body text-success">
      <GoogleMark />
      Confirmed with Google. Finish within 5 minutes.
    </p>
  )
}
