import type { Metadata } from "next"
import { PendingSignUp } from "@/app/(public)/check-your-email/pending-sign-up"
import { FooterLink } from "@/components/auth/footer-link"
import { SplitEdge } from "@/components/split-edge"

export const metadata: Metadata = {
  title: "Check your email · Laneway",
}

export default function CheckYourEmailPage() {
  return (
    <SplitEdge eyebrow="Boards, lists, cards" headline="Almost in. Go check your inbox.">
      <h1 className="text-display text-balance">Check your email</h1>
      <PendingSignUp />
      <p className="mt-section-gap text-meta text-muted-foreground">
        <FooterLink href="/sign-in">Back to sign in</FooterLink>
      </p>
    </SplitEdge>
  )
}
