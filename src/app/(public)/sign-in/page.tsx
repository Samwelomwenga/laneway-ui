import type { Metadata } from "next"
import { headers } from "next/headers"
import { Suspense } from "react"
import { SignInForm } from "@/app/(public)/sign-in/sign-in-form"
import { SignInNotice } from "@/app/(public)/sign-in/sign-in-notice"
import { FooterLink } from "@/components/auth/footer-link"
import { SplitEdge } from "@/components/split-edge"
import { safeReturnTo } from "@/lib/auth/return-to"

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
      <p className="mt-section-gap text-center text-meta text-muted-foreground">
        New to Laneway?
        {" "}
        <FooterLink href="/sign-up">Sign up</FooterLink>
      </p>
    </SplitEdge>
  )
}

async function SignedOutOnly({ searchParams }: Readonly<Pick<PageProps<"/sign-in">, "searchParams">>) {
  const { returnTo } = await searchParams
  const target = safeReturnTo(typeof returnTo === "string"
    ? returnTo
    : null)
  const sessionEnded = (await headers()).get("x-lnw-notice") === "ended"
  return (
    <>
      <SignInNotice sessionEnded={sessionEnded} />
      <SignInForm returnTo={target} />
    </>
  )
}
