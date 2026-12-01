"use client"

import type { LinkToken } from "@/components/email-link/use-link-token"
import { LinkButton, LinkButtons } from "@/components/email-link/link-actions"
import { BOARDS, EMAIL_SETTINGS } from "@/components/email-link/link-copy"
import { LinkEdge, MissingLink } from "@/components/email-link/link-edge"
import { LinkForm } from "@/components/email-link/link-form"
import { useLinkForm } from "@/components/email-link/use-link-form"
import { linkTokenKey, useLinkToken } from "@/components/email-link/use-link-token"
import { useConfirmEmailChange } from "@/hooks/use-auth"
import { noFields } from "@/lib/auth/form-fields"

export default function ConfirmEmailChangePage() {
  const token = useLinkToken()
  return <ConfirmEmailChange key={linkTokenKey(token)} token={token} />
}

function ConfirmEmailChange({ token }: Readonly<{ token: LinkToken }>) {
  const confirm = useConfirmEmailChange()
  const { phase, focus, formError, onSubmit } = useLinkForm({
    token,
    schema: noFields,
    defaultValues: {},
    mutation: confirm,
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
          title="Email changed"
          description="Sign in with your new email from now on. We sent your old address a link to undo this, good for 7 days."
        >
          <LinkButtons>
            <LinkButton to={BOARDS} />
          </LinkButtons>
        </LinkEdge>
      )
    case "dead":
      return (
        <LinkEdge
          phase={phase}
          focus={focus}
          title="This link doesn't work anymore"
          description="It may have expired, been used already, or been cancelled by a password reset. Your email hasn't changed. Ask for the change again from your email settings."
        >
          <LinkButtons>
            <LinkButton to={EMAIL_SETTINGS} />
          </LinkButtons>
        </LinkEdge>
      )
    case "taken":
      return (
        <LinkEdge
          phase={phase}
          focus={focus}
          title="That email belongs to someone else now"
          description="Someone else verified this address before you confirmed it, so your email stays the same."
        >
          <LinkButtons>
            <LinkButton to={EMAIL_SETTINGS} />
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
          title="Switch to your new email"
          description="Confirm this address and you'll sign in with it from now on. Your old address gets a link to undo the change for 7 days."
        >
          <LinkForm
            phase={phase}
            formError={formError}
            onSubmit={onSubmit}
            button="Confirm new email"
            working="Confirming"
            lifetime="Email change links work for 24 hours."
          />
        </LinkEdge>
      )
  }
}
