import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { LegalPage } from "@/components/legal/legal-page"
import { PRIVACY } from "@/lib/legal/privacy"
import { findVersion } from "@/lib/legal/versions"

export const metadata: Metadata = {
  title: `${PRIVACY.title} · Laneway`,
}

export function generateStaticParams() {
  return PRIVACY.versions.map(version => ({ version: version.effective }))
}

export default async function PrivacyVersionPage({ params }: Readonly<PageProps<"/privacy/[version]">>) {
  const version = findVersion(PRIVACY, (await params).version)
  if (version === undefined) {
    notFound()
  }
  return <LegalPage document={PRIVACY} version={version} />
}
