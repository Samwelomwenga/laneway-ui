import type { PageCopy } from "@/components/email-link/email-link-copy"
import { SIGN_IN } from "@/components/email-link/email-link-copy"
import { EmailLinkScreen } from "@/components/email-link/email-link-screen"
import { undoEmailChange } from "@/lib/auth/email-link-actions"

const COPY: PageCopy = {
  lifetime: "Undo links work for 7 days. After 5 incorrect passwords this link stops working.",
  fields: ["recentPassword", "newPassword"],
  ready: {
    title: "Didn't change your email?",
    description: "Take your sign-in back. We put this address back, set a new password, and sign everyone out.",
    button: "Undo the change",
    working: "Undoing",
  },
  done: {
    title: "Your email is back",
    description: "We set your new password and signed everyone out. Sign in with this email and the new password.",
    action: SIGN_IN,
  },
  dead: {
    title: "This undo link doesn't work anymore",
    description: "It may be more than 7 days old, already used, or locked after 5 incorrect passwords.",
    action: SIGN_IN,
    secondary: { label: "Reset your password", href: "/forgot-password" },
    afterword: {
      text: "Still signed in on another device?",
      link: { label: "Change your email back in Settings.", href: "/settings/email" },
    },
  },
  taken: {
    title: "Your old email belongs to someone else now",
    description: "Someone else verified that address since the change, so we can't put it back.",
    action: SIGN_IN,
  },
}

export default function UndoEmailChangePage() {
  return <EmailLinkScreen copy={COPY} action={undoEmailChange} />
}
