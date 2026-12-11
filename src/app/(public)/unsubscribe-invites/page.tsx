"use client"

import type { LinkToken } from "@/types/email-link"
import { LinkButton, LinkButtons } from "@/components/email-link/link-actions"
import { SIGN_IN } from "@/components/email-link/link-copy"
import { LinkEdge, MissingLink } from "@/components/email-link/link-edge"
import { LinkForm } from "@/components/email-link/link-form"
import { useLinkForm } from "@/components/email-link/use-link-form"
import { linkTokenKey, useLinkToken } from "@/components/email-link/use-link-token"
import { useUnsubscribeInvites } from "@/hooks/use-invites"
import { ApiError } from "@/lib/api/errors"
import { noFieldsSchema } from "@/lib/auth-schemas"
import { FALLBACK_ERROR_COPY } from "@/lib/auth/error-copy"

export default function UnsubscribeInvitesPage() {
  const token = useLinkToken()
  return <UnsubscribeInvites key={linkTokenKey(token)} token={token} />
}

function UnsubscribeInvites({ token }: Readonly<{ token: LinkToken }>) {
  const unsubscribe = useUnsubscribeInvites()
  const { phase, focus, formError, onSubmit } = useLinkForm({
    token,
    schema: noFieldsSchema,
    defaultValues: {},
    mutation: unsubscribe,
  })

  switch (phase) {
    case "missing":
      return <MissingLink />
    case "done":
      return (
        <LinkEdge
          phase={phase}
          focus={focus}
          title="Invite emails stopped"
          description="You won't get invite emails from Laneway anymore. Invites already sent still work."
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
          title="This link doesn't work"
          description={invalidTokenMessage(unsubscribe.error)}
        />
      )
    case "unread":
    case "ready":
    case "working":
      return (
        <LinkEdge
          phase={phase}
          focus={focus}
          title="Stop invite emails?"
          description="You won't get emails inviting you to Laneway boards or workspaces. Invites already sent still work."
        >
          <LinkForm
            phase={phase}
            formError={formError}
            onSubmit={onSubmit}
            button="Stop invite emails"
            working="Stopping"
            lifetime="This link keeps working, so you can use it again any time."
          />
        </LinkEdge>
      )
  }
}

function invalidTokenMessage(error: Error | null): string {
  const refusal = error instanceof ApiError
    ? error.errors.find(entry => entry.code === "invalidToken")
    : undefined
  return refusal?.message ?? FALLBACK_ERROR_COPY
}
