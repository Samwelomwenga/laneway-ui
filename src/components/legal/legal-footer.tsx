import Link from "next/link"
import { linkClassName } from "@/components/ui/button"

export function LegalFooter() {
  return (
    <nav aria-label="Legal" className="mt-section-gap flex flex-wrap justify-center gap-x-4 gap-y-1 text-meta text-muted-foreground">
      <Link className={linkClassName} href="/terms">Terms</Link>
      <Link className={linkClassName} href="/privacy">Privacy</Link>
      <Link className={linkClassName} href="/delete-account">Delete your account</Link>
    </nav>
  )
}
