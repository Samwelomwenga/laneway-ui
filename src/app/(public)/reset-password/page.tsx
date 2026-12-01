"use client"

import type { LinkToken } from "@/components/email-link/use-link-token"
import { FormProvider } from "react-hook-form"
import { z } from "zod"
import { PasswordField } from "@/components/auth/password-field"
import { LinkButton, LinkButtons } from "@/components/email-link/link-actions"
import { FORGOT_PASSWORD, NEW_PASSWORD, SIGN_IN } from "@/components/email-link/link-copy"
import { LinkEdge, MissingLink } from "@/components/email-link/link-edge"
import { LinkForm } from "@/components/email-link/link-form"
import { useLinkForm } from "@/components/email-link/use-link-form"
import { linkTokenKey, useLinkToken } from "@/components/email-link/use-link-token"
import { FieldGroup } from "@/components/ui/field"
import { useResetPassword } from "@/hooks/use-auth"
import { newPasswordField } from "@/lib/auth/form-fields"

const RESET_FIELDS = z.object({ newPassword: newPasswordField })

export default function ResetPasswordPage() {
  const token = useLinkToken()
  return <ResetPassword key={linkTokenKey(token)} token={token} />
}

function ResetPassword({ token }: Readonly<{ token: LinkToken }>) {
  const reset = useResetPassword()
  const { form, phase, focus, formError, onSubmit } = useLinkForm({
    token,
    schema: RESET_FIELDS,
    defaultValues: { newPassword: "" },
    mutation: reset,
  })

  switch (phase) {
    case "missing":
      return <MissingLink />
    case "done":
      return (
        <LinkEdge
          phase={phase}
          focus={focus}
          title="New password set"
          description="We signed you out everywhere. Sign in with your new password."
        >
          <LinkButtons>
            <LinkButton to={SIGN_IN} />
          </LinkButtons>
        </LinkEdge>
      )
    case "dead":
      return (
        <LinkEdge
          phase={phase}
          focus={focus}
          title="This reset link doesn't work anymore"
          description="It may have expired, been used already, or been replaced by a newer one. Reset links last 1 hour, so ask for a fresh one."
        >
          <LinkButtons>
            <LinkButton to={{ ...FORGOT_PASSWORD, label: "Get a new link" }} />
            <LinkButton to={SIGN_IN} variant="ghost" />
          </LinkButtons>
        </LinkEdge>
      )
    case "unread":
    case "ready":
    case "working":
      return (
        <LinkEdge
          phase={phase}
          focus={focus}
          title="Pick a new password"
          description="Once it's set, we sign you out everywhere, this device included. Then you sign in with the new one."
        >
          <LinkForm
            phase={phase}
            formError={formError}
            onSubmit={onSubmit}
            button="Set new password"
            working="Setting password"
            lifetime="Reset links work for 1 hour. Only the newest one works."
          >
            <FormProvider {...form}>
              <FieldGroup>
                <PasswordField name="newPassword" {...NEW_PASSWORD} />
              </FieldGroup>
            </FormProvider>
          </LinkForm>
        </LinkEdge>
      )
  }
}
