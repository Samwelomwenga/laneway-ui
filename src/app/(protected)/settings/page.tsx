import type { Metadata } from "next"
import { Suspense } from "react"
import { ProfilePane } from "@/app/(protected)/settings/panes"

export const metadata: Metadata = {
  title: "Settings · Laneway",
}

export default function SettingsPage() {
  return (
    <Suspense>
      <ProfilePane path="/settings" />
    </Suspense>
  )
}
