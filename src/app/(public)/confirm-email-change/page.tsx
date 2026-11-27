import type { PageCopy } from "@/components/email-link/email-link-copy"
import { BOARDS, EMAIL_SETTINGS } from "@/components/email-link/email-link-copy"
import { EmailLinkScreen } from "@/components/email-link/email-link-screen"
import { confirmEmailChange } from "@/lib/auth/email-link-actions"

const COPY: PageCopy = {
  lifetime: "Email change links work for 24 hours.",
  fields: [],
  ready: {
    title: "Switch to your new email",
    description: "Confirm this address and you'll sign in with it from now on. Your old address gets a link to undo the change for 7 days.",
    button: "Confirm new email",
    working: "Confirming",
  },
  done: {
    title: "Email changed",
    description: "Sign in with your new email from now on. We sent your old address a link to undo this, good for 7 days.",
    action: BOARDS,
  },
  dead: {
    title: "This link doesn't work anymore",
    description: "It may have expired, been used already, or been cancelled by a password reset. Your email hasn't changed. Ask for the change again from your email settings.",
    action: EMAIL_SETTINGS,
  },
  taken: {
    title: "That email belongs to someone else now",
    description: "Someone else verified this address before you confirmed it, so your email stays the same.",
    action: EMAIL_SETTINGS,
  },
}

export default function ConfirmEmailChangePage() {
  return <EmailLinkScreen copy={COPY} action={confirmEmailChange} />
}
