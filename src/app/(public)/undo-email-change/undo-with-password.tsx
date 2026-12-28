"use client"

import type { LinkToken } from "@/types/email-link"
import { FormProvider } from "react-hook-form"
import { DeadUndoLink, OldEmailTaken } from "@/app/(public)/undo-email-change/undo-outcomes"
import { PasswordField } from "@/components/auth/password-field"
import { LinkButton, LinkButtons } from "@/components/email-link/link-actions"
import { NEW_PASSWORD, RECENT_PASSWORD, SIGN_IN, UNDO_TITLE } from "@/components/email-link/link-copy"
import { LinkEdge, MissingLink } from "@/components/email-link/link-edge"
import { LinkForm } from "@/components/email-link/link-form"
import { useLinkForm } from "@/components/email-link/use-link-form"
import { FieldGroup } from "@/components/ui/field"
import { useUndoEmailChange } from "@/hooks/use-auth"
import { undoEmailChangeSchema } from "@/lib/auth-schemas"

export function UndoWithPassword({ token }: Readonly<{ token: LinkToken }>) {
  const undo = useUndoEmailChange()
  const { form, phase, focus, formError, onSubmit } = useLinkForm({
    token,
    schema: undoEmailChangeSchema,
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
      return <DeadUndoLink proof="password" focus={focus} />
    case "taken":
      return <OldEmailTaken focus={focus} />
    case "unread":
    case "ready":
    case "working":
      return (
        <LinkEdge
          phase={phase}
          focus={focus}
          title={UNDO_TITLE}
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
