import type { ReactNode } from "react"
import type { LinkTarget } from "@/components/email-link/link-copy"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export function LinkActions({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="flex w-full flex-col items-center gap-4">
      {children}
    </div>
  )
}

export function LinkButtons({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {children}
    </div>
  )
}

export function LinkButton({ to, variant = "default" }: Readonly<{ to: LinkTarget, variant?: "default" | "secondary" | "ghost" }>) {
  return (
    <Button variant={variant} nativeButton={false} render={<Link href={to.href} />}>
      {to.label}
    </Button>
  )
}
