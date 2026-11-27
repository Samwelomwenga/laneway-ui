import type { PageCopy } from "@/components/email-link/email-link-copy"
import { SIGN_IN } from "@/components/email-link/email-link-copy"
import { EmailLinkScreen } from "@/components/email-link/email-link-screen"
import { verifyEmail } from "@/lib/auth/email-link-actions"

const COPY: PageCopy = {
  lifetime: "Verification links work for 24 hours. Only the newest one works.",
  fields: [],
  ready: {
    title: "One press and you're in",
    description: "Verify your email to finish signing up. This signs you in on this device.",
    button: "Verify my email",
    working: "Verifying",
  },
  done: "sign-in-and-go-to-boards",
  dead: {
    title: "This link doesn't work anymore",
    description: "It may have expired, been used already, or been replaced by a newer one. If you already verified, sign in. If not, we can send a fresh link.",
    action: SIGN_IN,
    resend: true,
  },
}

export default function VerifyEmailPage() {
  return <EmailLinkScreen copy={COPY} action={verifyEmail} />
}
