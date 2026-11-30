import type { Metadata } from "next"
import { Suspense } from "react"
import { EmailPane } from "@/app/(protected)/settings/panes"

export const metadata: Metadata = {
  title: "Email · Settings · Laneway",
}

export default function EmailPage() {
  return (
    <Suspense>
      <EmailPane path="/settings/email" />
    </Suspense>
  )
}
