import type { Metadata } from "next"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { Suspense } from "react"
import { SignInForm } from "@/app/(public)/sign-in/sign-in-form"
import { FooterLink } from "@/components/auth/footer-link"
import { SplitEdge } from "@/components/split-edge"
import { safeReturnTo } from "@/lib/auth/return-to"
import { verifySession } from "@/lib/auth/session"

export const metadata: Metadata = {
  title: "Sign in · Laneway",
}

export default function SignInPage({ searchParams }: Readonly<PageProps<"/sign-in">>) {
  return (
    <SplitEdge eyebrow="Boards, lists, cards" headline="Pick up right where you left off.">
      <h1 className="text-display text-balance">Welcome back</h1>
      <p className="mt-2 text-body text-pretty text-muted-foreground">Sign in to get back to your boards.</p>
      <Suspense>
        <SignedOutOnly searchParams={searchParams} />
      </Suspense>
      <div className="mt-section-gap flex flex-col gap-2 text-meta text-muted-foreground">
        <FooterLink href="/forgot-password">Forgot your password?</FooterLink>
        <span>
          New to Laneway?
          {" "}
          <FooterLink href="/sign-up">Sign up</FooterLink>
        </span>
      </div>
    </SplitEdge>
  )
}

async function SignedOutOnly({ searchParams }: Readonly<Pick<PageProps<"/sign-in">, "searchParams">>) {
  const { returnTo } = await searchParams
  const target = safeReturnTo(typeof returnTo === "string"
    ? returnTo
    : null)
  if (await verifySession() !== null) {
    redirect(target)
  }
  const sessionEnded = (await headers()).get("x-lnw-notice") === "ended"
  return <SignInForm returnTo={target} sessionEnded={sessionEnded} />
}
