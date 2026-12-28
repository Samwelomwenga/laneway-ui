import Link from "next/link"
import { invitedPasswordHref } from "@/app/(public)/sign-up/invite-link"
import { GoogleButton } from "@/components/auth/google-button"
import { Button } from "@/components/ui/button"
import { focusOnMount } from "@/lib/utils"

type DifferentAddressProps = Readonly<{
  invitedEmail: string
  googleEmail: string
  returnTo: string
  onCarryOn: () => void
}>

export function DifferentAddress({ invitedEmail, googleEmail, returnTo, onCarryOn }: DifferentAddressProps) {
  return (
    <>
      <h1 ref={focusOnMount} tabIndex={-1} className="text-display text-balance outline-none">That's a different address</h1>
      <p className="mt-2 text-body text-pretty text-muted-foreground">
        Your invite went to
        {" "}
        <Address>{invitedEmail}</Address>
        , and you picked
        {" "}
        <Address>{googleEmail}</Address>
        . Signing up with this one won't join your boards.
      </p>
      <div className="mt-section-gap flex flex-col gap-3">
        <GoogleButton returnTo={returnTo} label="Pick another Google account" />
        <Button
          variant="secondary"
          className="h-auto min-h-control py-1.5 text-center whitespace-normal"
          nativeButton={false}
          render={<Link className="wrap-anywhere" href={invitedPasswordHref(invitedEmail)}>{`Use a password with ${invitedEmail}`}</Link>}
        />
        <Button variant="ghost" onClick={onCarryOn}>Carry on without the invite</Button>
      </div>
    </>
  )
}

function Address({ children }: Readonly<{ children: string }>) {
  return <strong className="font-semibold wrap-anywhere text-foreground">{children}</strong>
}
