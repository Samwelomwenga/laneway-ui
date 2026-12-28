import type { DeadReason } from "@/app/(public)/sign-up/google/google-sign-up-failure"
import { FooterLink } from "@/components/auth/footer-link"
import { GoogleButton } from "@/components/auth/google-button"
import { focusOnMount } from "@/lib/utils"

const REASONS: Record<DeadReason, string> = {
  noSignUp: "A Google sign-up times out after 30 minutes, and we don't keep anything from it. Pick your Google account again to carry on.",
  taken: "Someone signed up with that Google account or email while this page was open. Pick your Google account again to carry on.",
}

export function StartAgain({ reason, returnTo }: Readonly<{ reason: DeadReason, returnTo: string }>) {
  return (
    <>
      <h1 ref={focusOnMount} tabIndex={-1} className="text-display text-balance outline-none">Start again with Google</h1>
      <p className="mt-2 text-body text-pretty text-muted-foreground">{REASONS[reason]}</p>
      <GoogleButton returnTo={returnTo} className="mt-section-gap" />
      <p className="mt-section-gap text-center text-meta text-muted-foreground">
        Rather use a password?
        {" "}
        <FooterLink href="/sign-up">Sign up with an email</FooterLink>
      </p>
    </>
  )
}
