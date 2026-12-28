"use client"

import type { ReactNode } from "react"
import { useState } from "react"
import { InviteEdge } from "@/app/(public)/sign-up/invite-edge"
import { useInviteLink } from "@/app/(public)/sign-up/invite-link"
import { SignUpForm } from "@/app/(public)/sign-up/sign-up-form"
import { FooterLink } from "@/components/auth/footer-link"
import { GoogleButton } from "@/components/auth/google-button"
import { Button } from "@/components/ui/button"
import { rememberInvitedEmail } from "@/lib/auth/invited-email"

export function InviteLanding({ children: usualPage }: Readonly<{ children: ReactNode }>) {
  const { invitedEmail, opensPasswordForm } = useInviteLink()
  return invitedEmail === null
    ? <>{usualPage}</>
    : <InvitePage key={invitedEmail} invitedEmail={invitedEmail} opensPasswordForm={opensPasswordForm} />
}

function InvitePage({ invitedEmail, opensPasswordForm }: Readonly<{ invitedEmail: string, opensPasswordForm: boolean }>) {
  const [pickedPassword, setPickedPassword] = useState(false)
  return (
    <InviteEdge>
      <h1 className="text-display text-balance">Join your team on Laneway</h1>
      <p className="mt-2 text-body text-pretty text-muted-foreground">Your invite is for this address. Only this address opens it.</p>
      <p className="mt-4 rounded-card border border-border bg-secondary px-3.5 py-3 text-card-title wrap-anywhere">{invitedEmail}</p>
      <GoogleButton returnTo="/" className="mt-section-gap" onClick={() => rememberInvitedEmail(invitedEmail)} />
      {pickedPassword || opensPasswordForm
        ? <SignUpForm email={invitedEmail} />
        : <Button variant="ghost" className="mt-3 w-full" onClick={() => setPickedPassword(true)}>Use a password instead</Button>}
      <p className="mt-section-gap text-center text-meta text-muted-foreground">
        Already use Laneway?
        {" "}
        <FooterLink href="/sign-in">Sign in</FooterLink>
      </p>
    </InviteEdge>
  )
}
