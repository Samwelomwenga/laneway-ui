import type { Metadata } from "next"
import { Suspense } from "react"
import { AppearancePane } from "@/app/(protected)/settings/panes"

export const metadata: Metadata = {
  title: "Appearance · Settings · Laneway",
}

export default function AppearancePage() {
  return (
    <Suspense>
      <AppearancePane path="/settings/appearance" />
    </Suspense>
  )
}
