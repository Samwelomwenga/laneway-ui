"use client"

import type { GoogleConfirmation } from "@/hooks/use-google-confirmation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { FormProvider, useForm, useFormState } from "react-hook-form"
import { ConfirmedWithGoogle, ConfirmWithGoogleFirst } from "@/app/(protected)/settings/confirm-with-google"
import { FormOutcome } from "@/app/(protected)/settings/form-outcome"
import { GoogleReturnNotice } from "@/app/(protected)/settings/google-return-notice"
import { confirmedRefusalCopy } from "@/app/(protected)/settings/password-checked-failure"
import { usePasswordChecked } from "@/app/(protected)/settings/use-password-checked"
import { Notice } from "@/components/auth/notice"
import { PasswordField } from "@/components/auth/password-field"
import { UnderstoodCheckbox } from "@/components/deletion/understood-checkbox"
import { Button } from "@/components/ui/button"
import { FieldGroup, FieldSet } from "@/components/ui/field"
import { useLeaveLaneway } from "@/hooks/use-auth"
import { useUnsaved } from "@/hooks/use-unsaved"
import { leaveLanewaySchema } from "@/lib/auth-schemas"
import { lastAdminCopy } from "@/lib/auth/error-copy"

const LOST_CHANGE_LABEL = "Leave Laneway"

type LeaveFormProps = Readonly<{
  deletionDate: string
  soleAdminOf: readonly string[]
  confirmation: GoogleConfirmation
}>

export function LeaveForm(props: LeaveFormProps) {
  const { soleAdminOf, confirmation } = props
  if (!confirmation.isAsking) {
    return <LeaveNowForm key={confirmation.proof} {...props} />
  }
  const refused = soleAdminOf.length > 0
  return (
    <div className="mt-section-gap">
      <GoogleReturnNotice googleReturn={confirmation.googleReturn} purpose="confirm" />
      {refused && <Notice tone="error" className="mb-6 max-w-120">{lastAdminCopy(soleAdminOf)}</Notice>}
      <ConfirmWithGoogleFirst
        confirmation={confirmation}
        why="Google confirms it's you before you leave Laneway."
        disabled={refused}
      />
    </div>
  )
}

function LeaveNowForm({ deletionDate, soleAdminOf, confirmation }: LeaveFormProps) {
  const hasPassword = confirmation.proof === "password"
  const leaveLaneway = useLeaveLaneway(confirmation)
  const [understoodDate, setUnderstoodDate] = useState<string | null>(null)
  const understood = understoodDate === deletionDate
  const form = useForm({
    resolver: zodResolver(leaveLanewaySchema(confirmation.proof)),
    defaultValues: {
      leavePassword: hasPassword ? "" : undefined,
    },
  })
  const check = usePasswordChecked(form, { password: "leavePassword" }, leaveLaneway, hasPassword ? undefined : confirmedRefusalCopy)
  const refused = soleAdminOf.length > 0
  const { isDirty } = useFormState({ control: form.control })
  useUnsaved(isDirty ? LOST_CHANGE_LABEL : null)

  return (
    <>
      <FormOutcome notice={refused
        ? lastAdminCopy(soleAdminOf)
        : check.notice}
      />
      <FormProvider {...form}>
        <form
          noValidate
          method="post"
          className="mt-section-gap max-w-100"
          onSubmit={(event) => {
            void form.handleSubmit(({ leavePassword }) => check.submit({ password: leavePassword }))(event)
          }}
        >
          <FieldSet disabled={check.blocked || refused}>
            <FieldGroup>
              {!hasPassword && <ConfirmedWithGoogle />}
              <UnderstoodCheckbox
                deletionDate={deletionDate}
                checked={understood}
                onCheckedChange={checked => setUnderstoodDate(checked ? deletionDate : null)}
              />
              {hasPassword && <PasswordField name="leavePassword" label="Password" autoComplete="current-password" />}
              <div>
                <Button type="submit" variant="destructive" disabled={!understood || check.pending}>
                  {check.pending
                    ? "Leaving…"
                    : "Leave Laneway"}
                </Button>
              </div>
            </FieldGroup>
          </FieldSet>
        </form>
      </FormProvider>
    </>
  )
}
