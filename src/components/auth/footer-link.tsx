import Link from "next/link"

export const footerLinkClassName = "text-foreground underline underline-offset-4 hover:text-ring"

export function FooterLink({ href, children }: Readonly<{ href: string, children: React.ReactNode }>) {
  return <Link className={footerLinkClassName} href={href}>{children}</Link>
}
