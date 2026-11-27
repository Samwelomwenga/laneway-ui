import type { Metadata } from "next"
import Link from "next/link"
import { SplitEdge } from "@/components/split-edge"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

export const metadata: Metadata = {
  title: "Split edge · Laneway",
}

function FooterLink({ href, children }: Readonly<{ href: string, children: React.ReactNode }>) {
  return <Link className="text-foreground underline underline-offset-4 hover:text-ring" href={href}>{children}</Link>
}

export default function SplitEdgeSpecimenPage() {
  return (
    <SplitEdge eyebrow="Boards, lists, cards" headline="Pick up right where you left off.">
      <h1 className="text-display text-balance">Welcome back</h1>
      <p className="mt-2 text-body text-pretty text-muted-foreground">Sign in to get back to your boards.</p>
      <form className="mt-section-gap">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="specimen-email">Email</FieldLabel>
            <Input id="specimen-email" type="email" autoComplete="email" />
          </Field>
          <Field>
            <FieldLabel htmlFor="specimen-password">Password</FieldLabel>
            <Input id="specimen-password" type="password" autoComplete="current-password" />
          </Field>
          <Button type="submit" className="w-full">Sign in</Button>
        </FieldGroup>
      </form>
      <div className="mt-section-gap flex flex-col gap-2 text-meta text-muted-foreground">
        <FooterLink href="/specimen/split-edge">Forgot your password?</FooterLink>
        <span>
          New to Laneway?
          {" "}
          <FooterLink href="/specimen/split-edge">Sign up</FooterLink>
        </span>
      </div>
    </SplitEdge>
  )
}
