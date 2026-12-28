"use client"

import type { SignUpValues } from "@/lib/auth-schemas"
import Link from "next/link"
import { Controller, useFormContext, useWatch } from "react-hook-form"
import { ConfirmCheckbox } from "@/components/auth/confirm-checkbox"
import { Button, linkClassName } from "@/components/ui/button"
import { accountFreeCopy } from "@/lib/auth/error-copy"

type Agreements = Pick<SignUpValues, "termsAccepted" | "ageConfirmed">

export function AgreeAndSubmit({ busy }: Readonly<{ busy: boolean }>) {
  const { control } = useFormContext<Agreements>()
  const [termsAccepted, ageConfirmed] = useWatch({
    control,
    name: ["termsAccepted", "ageConfirmed"],
  })
  return (
    <>
      <Controller
        control={control}
        name="termsAccepted"
        render={({ field }) => (
          <ConfirmCheckbox id="terms-accepted" checked={field.value} onCheckedChange={field.onChange}>
            I agree to the
            {" "}
            <Link className={linkClassName} href="/terms" target="_blank">Terms of Service</Link>
            {" "}
            and have read the
            {" "}
            <Link className={linkClassName} href="/privacy" target="_blank">Privacy policy</Link>
          </ConfirmCheckbox>
        )}
      />
      <Controller
        control={control}
        name="ageConfirmed"
        render={({ field }) => (
          <ConfirmCheckbox id="age-confirmed" checked={field.value} onCheckedChange={field.onChange}>
            I am 18 or older
          </ConfirmCheckbox>
        )}
      />
      <Button type="submit" className="w-full" disabled={busy || !termsAccepted || !ageConfirmed}>
        {busy
          ? "One moment…"
          : accountFreeCopy.signUp}
      </Button>
    </>
  )
}
