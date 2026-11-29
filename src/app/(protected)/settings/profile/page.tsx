import type { Metadata } from "next"
import { Suspense } from "react"
import { ProfilePane } from "@/app/(protected)/settings/panes"

export const metadata: Metadata = {
  title: "Profile · Settings · Laneway",
}

export default function ProfilePage() {
  return (
    <Suspense>
      <ProfilePane path="/settings/profile" />
    </Suspense>
  )
}
