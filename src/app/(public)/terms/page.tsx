import type { Metadata } from "next"
import { LegalPage } from "@/components/legal/legal-page"
import { TERMS } from "@/lib/legal/terms"

export const metadata: Metadata = {
  title: `${TERMS.title} · Laneway`,
}

export default function TermsPage() {
  return <LegalPage document={TERMS} version={TERMS.versions[0]} />
}
