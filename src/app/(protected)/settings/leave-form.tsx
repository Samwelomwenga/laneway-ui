"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { FormProvider, useForm, useFormState } from "react-hook-form"
import { FormOutcome } from "@/app/(protected)/settings/form-outcome"
import { usePasswordChecked } from "@/app/(protected)/settings/use-password-checked"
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
}>

export function LeaveForm({ deletionDate, soleAdminOf }: LeaveFormProps) {
  const leaveLaneway = useLeaveLaneway()
  const [understoodDate, setUnderstoodDate] = useState<string | null>(null)
  const understood = understoodDate === deletionDate
  const form = useForm({
    resolver: zodResolver(leaveLanewaySchema),
    defaultValues: { password: "" },
  })
  const check = usePasswordChecked(form, { password: "password" }, leaveLaneway)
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
            void form.handleSubmit(values => check.submit(values))(event)
          }}
        >
          <FieldSet disabled={check.blocked || refused}>
            <FieldGroup>
              <UnderstoodCheckbox
                deletionDate={deletionDate}
                checked={understood}
                onCheckedChange={checked => setUnderstoodDate(checked ? deletionDate : null)}
              />
              <PasswordField name="password" label="Password" autoComplete="current-password" />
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
