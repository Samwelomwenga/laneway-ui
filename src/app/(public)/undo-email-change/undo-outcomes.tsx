import type { ProofKind } from "@/types/auth"
import Link from "next/link"
import { LinkActions, LinkButton, LinkButtons } from "@/components/email-link/link-actions"
import { EMAIL_SETTINGS, FORGOT_PASSWORD, SIGN_IN, UNDO_TITLE } from "@/components/email-link/link-copy"
import { LinkEdge } from "@/components/email-link/link-edge"
import { linkClassName } from "@/components/ui/button"

const WHY_DEAD = {
  password: "It may be more than 7 days old, already used, or locked after 5 incorrect passwords.",
  google: "It may be more than 7 days old or already used.",
} as const satisfies Record<ProofKind, string>

export function UnreadUndoLink() {
  return (
    <LinkEdge
      phase="unread"
      focus={false}
      title={UNDO_TITLE}
      description="Take your sign-in back. We put this address back and sign everyone out."
    />
  )
}

export function DeadUndoLink({ proof, focus }: Readonly<{ proof: ProofKind, focus: boolean }>) {
  return (
    <LinkEdge
      phase="dead"
      focus={focus}
      title="This undo link doesn't work anymore"
      description={WHY_DEAD[proof]}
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
}

export function OldEmailTaken({ focus }: Readonly<{ focus: boolean }>) {
  return (
    <LinkEdge
      phase="taken"
      focus={focus}
      title="Your old email belongs to someone else now"
      description="Someone else verified that address since the change, so we can't put it back."
    >
      <LinkButtons>
        <LinkButton to={SIGN_IN} />
      </LinkButtons>
    </LinkEdge>
  )
}
