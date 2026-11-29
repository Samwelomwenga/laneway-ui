import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Suspense } from "react"
import { SignUpForm } from "@/app/(public)/sign-up/sign-up-form"
import { FooterLink } from "@/components/auth/footer-link"
import { SplitEdge } from "@/components/split-edge"
import { accountFreeCopy } from "@/lib/auth/error-copy"
import { safeReturnTo } from "@/lib/auth/return-to"
import { verifySession } from "@/lib/auth/session"

export const metadata: Metadata = {
  title: "Sign up · Laneway",
}

export default function SignUpPage({ searchParams }: Readonly<PageProps<"/sign-up">>) {
  return (
    <SplitEdge eyebrow="Boards, lists, cards" headline="Get the work out of your head and onto a board.">
      <h1 className="text-display text-balance">{accountFreeCopy.signUp}</h1>
      <p className="mt-2 text-body text-pretty text-muted-foreground">Takes a minute. You'll confirm your email after.</p>
      <Suspense>
        <SignedOutOnly searchParams={searchParams} />
      </Suspense>
      <p className="mt-section-gap text-center text-meta text-muted-foreground">
        {accountFreeCopy.alreadySignedUp.text}
        {" "}
        <FooterLink href="/sign-in">{accountFreeCopy.alreadySignedUp.link}</FooterLink>
      </p>
    </SplitEdge>
  )
}

async function SignedOutOnly({ searchParams }: Readonly<Pick<PageProps<"/sign-up">, "searchParams">>) {
  const { returnTo } = await searchParams
  if (await verifySession() !== null) {
    redirect(safeReturnTo(typeof returnTo === "string"
      ? returnTo
      : null))
  }
  return <SignUpForm />
}
