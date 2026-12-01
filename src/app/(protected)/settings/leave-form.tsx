"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { FormProvider, useForm, useFormState } from "react-hook-form"
import { z } from "zod"
import { FormOutcome } from "@/app/(protected)/settings/form-outcome"
import { usePasswordChecked } from "@/app/(protected)/settings/use-password-checked"
import { PasswordField } from "@/components/auth/password-field"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field"
import { useLeaveLaneway } from "@/hooks/use-auth"
import { useUnsaved } from "@/hooks/use-unsaved"

const LOST_CHANGE_LABEL = "Leave Laneway"

const LEAVE_FIELDS = z.object({
  password: z.string().min(1, { error: "Enter your password." }),
})

export function LeaveForm() {
  const leaveLaneway = useLeaveLaneway()
  const [understood, setUnderstood] = useState(false)
  const form = useForm({
    resolver: zodResolver(LEAVE_FIELDS),
    defaultValues: { password: "" },
  })
  const check = usePasswordChecked(form, { password: "password" }, leaveLaneway)
  const { isDirty } = useFormState({ control: form.control })
  useUnsaved(isDirty ? LOST_CHANGE_LABEL : null)

  return (
    <>
      <FormOutcome notice={check.notice} />
      <FormProvider {...form}>
        <form
          noValidate
          method="post"
          className="mt-section-gap max-w-100"
          onSubmit={(event) => {
            void form.handleSubmit(values => check.submit(values))(event)
          }}
        >
          <FieldSet disabled={check.blocked}>
            <FieldGroup>
              <Field orientation="horizontal" className="items-start">
                <Checkbox id="understood" checked={understood} onCheckedChange={setUnderstood} className="mt-1" />
                <FieldLabel htmlFor="understood" className="text-body">I understand this deletes me from Laneway for good.</FieldLabel>
              </Field>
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
