"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { FormProvider, useForm } from "react-hook-form"
import { AgreeAndSubmit } from "@/app/(public)/sign-up/agree-and-submit"
import { signUpDetails } from "@/app/(public)/sign-up/sign-up-details"
import { signUpFailure } from "@/app/(public)/sign-up/sign-up-failure"
import { SignUpResult } from "@/app/(public)/sign-up/sign-up-result"
import { UsernameField } from "@/app/(public)/sign-up/username-field"
import { PasswordField } from "@/components/auth/password-field"
import { TextField } from "@/components/auth/text-field"
import { FieldGroup } from "@/components/ui/field"
import { useSignUp } from "@/hooks/use-auth"
import { signUpSchema } from "@/lib/auth-schemas"

function focusFirstName(form: HTMLFormElement | null) {
  form?.querySelector<HTMLInputElement>("#firstName")?.focus()
}

export function SignUpForm({ email }: Readonly<{ email: string }>) {
  const signUp = useSignUp()
  const form = useForm({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      username: "",
      email,
      password: "",
      termsAccepted: false,
      ageConfirmed: false,
    },
  })

  return (
    <>
      {signUp.error !== null && <SignUpResult failure={signUpFailure(signUp.error)} submittedAt={signUp.submittedAt} />}
      <FormProvider {...form}>
        <form
          ref={focusFirstName}
          noValidate
          method="post"
          className="mt-form-gap"
          onSubmit={(event) => {
            void form.handleSubmit(({ termsAccepted: _, ...values }) => {
              signUp.mutate({
                ...values,
                ...signUpDetails(),
              }, {
                onError: (error) => {
                  const failure = signUpFailure(error)
                  if (failure.status === "staleTerms") {
                    location.reload()
                    return
                  }
                  if (failure.status !== "rejected") {
                    return
                  }
                  for (const [field, message] of Object.entries(failure.errors)) {
                    form.setError(field as keyof typeof failure.errors, { type: "server", message })
                  }
                },
              })
            })(event)
          }}
        >
          <FieldGroup>
            <TextField name="email" label="Email" type="email" autoComplete="email" maxLength={255} />
            <div className="grid grid-cols-2 gap-3">
              <TextField name="firstName" label="First name" autoComplete="given-name" maxLength={50} />
              <TextField name="lastName" label="Last name" autoComplete="family-name" maxLength={50} />
            </div>
            <UsernameField />
            <PasswordField
              name="password"
              label="Password"
              autoComplete="new-password"
              hint="Use 8 to 128 characters. Leave out your username, your email, and the word laneway."
            />
            <AgreeAndSubmit busy={signUp.isPending || signUp.isSuccess} />
          </FieldGroup>
        </form>
      </FormProvider>
    </>
  )
}
