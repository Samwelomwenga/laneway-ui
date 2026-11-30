import type { Metadata } from "next"
import { Suspense } from "react"
import { SessionsPane } from "@/app/(protected)/settings/panes"

export const metadata: Metadata = {
  title: "Sessions · Settings · Laneway",
}

export default function SessionsPage() {
  return (
    <Suspense>
      <SessionsPane path="/settings/sessions" />
    </Suspense>
  )
}
