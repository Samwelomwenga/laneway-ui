import type { PageCopy } from "@/components/email-link/email-link-copy"
import { SIGN_IN } from "@/components/email-link/email-link-copy"
import { EmailLinkScreen } from "@/components/email-link/email-link-screen"
import { resetPassword } from "@/lib/auth/email-link-actions"

const COPY: PageCopy = {
  lifetime: "Reset links work for 1 hour. Only the newest one works.",
  fields: ["newPassword"],
  ready: {
    title: "Pick a new password",
    description: "Once it's set, we sign you out everywhere, this device included. Then you sign in with the new one.",
    button: "Set new password",
    working: "Setting password",
  },
  done: {
    title: "New password set",
    description: "We signed you out everywhere. Sign in with your new password.",
    action: SIGN_IN,
  },
  dead: {
    title: "This reset link doesn't work anymore",
    description: "It may have expired, been used already, or been replaced by a newer one. Reset links last 1 hour, so ask for a fresh one.",
    action: { label: "Get a new link", href: "/forgot-password" },
    secondary: SIGN_IN,
  },
}

export default function ResetPasswordPage() {
  return <EmailLinkScreen copy={COPY} action={resetPassword} />
}
