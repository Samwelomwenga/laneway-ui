"use client"

import type { ReactNode } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { FormProvider, useForm } from "react-hook-form"
import { GoogleButton } from "@/components/auth/google-button"
import { TextField } from "@/components/auth/text-field"
import { Button } from "@/components/ui/button"
import { FieldGroup, FieldSeparator } from "@/components/ui/field"
import { emailStepSchema } from "@/lib/auth-schemas"

type GoogleOrEmailProps = Readonly<{
  returnTo: string
  defaultEmail?: string
  /** The rest of the form, email field included, once the user continues with an email. */
  children: (email: string) => ReactNode
}>

export function GoogleOrEmail({ returnTo, defaultEmail = "", children }: GoogleOrEmailProps) {
  const [email, setEmail] = useState<string | null>(null)
  return (
    <>
      <GoogleButton returnTo={returnTo} className="mt-section-gap" />
      <FieldSeparator className="mt-form-gap mb-0">or</FieldSeparator>
      {email === null
        ? <EmailStep defaultEmail={defaultEmail} onContinue={setEmail} />
        : children(email)}
    </>
  )
}

function EmailStep({ defaultEmail, onContinue }: Readonly<{ defaultEmail: string, onContinue: (email: string) => void }>) {
  const form = useForm({
    resolver: zodResolver(emailStepSchema),
    defaultValues: { email: defaultEmail },
  })
  return (
    <FormProvider {...form}>
      <form
        noValidate
        method="post"
        className="mt-form-gap"
        onSubmit={(event) => {
          void form.handleSubmit(({ email }) => onContinue(email))(event)
        }}
      >
        <FieldGroup>
          <TextField name="email" label="Email" type="email" autoComplete="email" maxLength={255} />
          <Button type="submit" className="w-full">Continue with email</Button>
        </FieldGroup>
      </form>
    </FormProvider>
  )
}
