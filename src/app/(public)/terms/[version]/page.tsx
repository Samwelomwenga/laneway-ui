import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { LegalPage } from "@/components/legal/legal-page"
import { TERMS } from "@/lib/legal/terms"
import { findVersion } from "@/lib/legal/versions"

export const metadata: Metadata = {
  title: `${TERMS.title} · Laneway`,
}

export function generateStaticParams() {
  return TERMS.versions.map(version => ({ version: version.effective }))
}

export default async function TermsVersionPage({ params }: Readonly<PageProps<"/terms/[version]">>) {
  const version = findVersion(TERMS, (await params).version)
  if (version === undefined) {
    notFound()
  }
  return <LegalPage document={TERMS} version={version} />
}
