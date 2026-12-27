import type { Metadata } from "next"
import { LegalPage } from "@/components/legal/legal-page"
import { PRIVACY } from "@/lib/legal/privacy"

export const metadata: Metadata = {
  title: `${PRIVACY.title} · Laneway`,
}

export default function PrivacyPage() {
  return <LegalPage document={PRIVACY} version={PRIVACY.versions[0]} />
}
