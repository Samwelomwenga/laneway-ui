import Link from "next/link"
import { Button, linkClassName } from "@/components/ui/button"

export function FooterLink({ href, children }: Readonly<{ href: string, children: React.ReactNode }>) {
  return <Link className={linkClassName} href={href}>{children}</Link>
}

export function FooterButton({ onClick, children }: Readonly<{ onClick: () => void, children: React.ReactNode }>) {
  return <Button variant="link" size="inline" className="self-start" onClick={onClick}>{children}</Button>
}
