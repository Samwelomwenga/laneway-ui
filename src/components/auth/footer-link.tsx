import Link from "next/link"

export function FooterLink({ href, children }: Readonly<{ href: string, children: React.ReactNode }>) {
  return <Link className="text-foreground underline underline-offset-4 hover:text-ring" href={href}>{children}</Link>
}
