"use client"

import type { LinkToken } from "@/components/email-link/use-link-token"
import Link from "next/link"
import { FormProvider } from "react-hook-form"
import { z } from "zod"
import { PasswordField } from "@/components/auth/password-field"
import { LinkActions, LinkButton, LinkButtons } from "@/components/email-link/link-actions"
import { EMAIL_SETTINGS, FORGOT_PASSWORD, NEW_PASSWORD, RECENT_PASSWORD, SIGN_IN } from "@/components/email-link/link-copy"
import { LinkEdge, MissingLink } from "@/components/email-link/link-edge"
import { LinkForm } from "@/components/email-link/link-form"
import { useLinkForm } from "@/components/email-link/use-link-form"
import { linkTokenKey, useLinkToken } from "@/components/email-link/use-link-token"
import { linkClassName } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { useUndoEmailChange } from "@/hooks/use-auth"
import { newPasswordField } from "@/lib/auth/form-fields"

const UNDO_FIELDS = z.object({
  recentPassword: z.string().min(1, { error: "Enter a password you had before the email changed, or since." }),
  newPassword: newPasswordField,
})

export default function UndoEmailChangePage() {
  const token = useLinkToken()
  return <UndoEmailChange key={linkTokenKey(token)} token={token} />
}

function UndoEmailChange({ token }: Readonly<{ token: LinkToken }>) {
  const undo = useUndoEmailChange()
  const { form, phase, focus, formError, onSubmit } = useLinkForm({
    token,
    schema: UNDO_FIELDS,
    defaultValues: { recentPassword: "", newPassword: "" },
    mutation: undo,
    canBeTaken: true,
  })

  switch (phase) {
    case "missing":
      return <MissingLink />
    case "done":
      return (
        <LinkEdge
          phase={phase}
          focus={focus}
          title="Your email is back"
          description="We set your new password and signed everyone out. Sign in with this email and the new password."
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
          title="This undo link doesn't work anymore"
          description="It may be more than 7 days old, already used, or locked after 5 incorrect passwords."
        >
          <LinkActions>
            <LinkButtons>
              <LinkButton to={SIGN_IN} />
              <LinkButton to={FORGOT_PASSWORD} variant="ghost" />
            </LinkButtons>
            <p className="text-body text-muted-foreground">
              Still signed in on another device?
              {" "}
              <Link href={EMAIL_SETTINGS.href} className={linkClassName}>
                Change your email back in Settings.
              </Link>
            </p>
          </LinkActions>
        </LinkEdge>
      )
    case "taken":
      return (
        <LinkEdge
          phase={phase}
          focus={focus}
          title="Your old email belongs to someone else now"
          description="Someone else verified that address since the change, so we can't put it back."
        >
          <LinkButtons>
            <LinkButton to={SIGN_IN} />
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
          title="Didn't change your email?"
          description="Take your sign-in back. We put this address back, set a new password, and sign everyone out."
        >
          <LinkForm
            phase={phase}
            formError={formError}
            onSubmit={onSubmit}
            button="Undo the change"
            working="Undoing"
            lifetime="Undo links work for 7 days. After 5 incorrect passwords this link stops working."
          >
            <FormProvider {...form}>
              <FieldGroup>
                <PasswordField name="recentPassword" {...RECENT_PASSWORD} />
                <PasswordField name="newPassword" {...NEW_PASSWORD} />
              </FieldGroup>
            </FormProvider>
          </LinkForm>
        </LinkEdge>
      )
  }
}
