import type { FieldValues, UseFormReturn } from "react-hook-form"
import { FormProvider } from "react-hook-form"
import { FormOutcome } from "@/app/(protected)/settings/form-outcome"
import { Button } from "@/components/ui/button"
import { FieldGroup, FieldSet } from "@/components/ui/field"
import { focusOnMount } from "@/lib/utils"

type RowFormProps<T extends FieldValues> = Readonly<{
  label: string
  form: UseFormReturn<T>
  check: Readonly<{ pending: boolean, blocked: boolean, notice: string | null }>
  submit: Readonly<Pick<React.ComponentProps<typeof Button>, "variant" | "className" | "children">>
  onSubmit: (values: T) => void
  onCancel: () => void
  children: React.ReactNode
}>

export function RowForm<T extends FieldValues>({ label, form, check, submit, onSubmit, onCancel, children }: RowFormProps<T>) {
  return (
    <div ref={focusOnMount} tabIndex={-1} role="group" aria-label={label} className="max-w-100 outline-none">
      <FormOutcome notice={check.notice} />
      <FormProvider {...form}>
        <form
          noValidate
          method="post"
          className="mt-form-gap"
          onSubmit={(event) => {
            void form.handleSubmit(onSubmit)(event)
          }}
        >
          <FieldGroup>
            <FieldSet disabled={check.blocked}>
              <FieldGroup>{children}</FieldGroup>
            </FieldSet>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant={submit.variant} className={submit.className} disabled={check.pending || check.blocked}>
                {check.pending
                  ? "Checking…"
                  : submit.children}
              </Button>
              <Button type="button" variant="ghost" disabled={check.pending} onClick={onCancel}>Cancel</Button>
            </div>
          </FieldGroup>
        </form>
      </FormProvider>
    </div>
  )
}
