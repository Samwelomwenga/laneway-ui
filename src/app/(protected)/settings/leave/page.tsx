import type { Metadata } from "next"
import { Suspense } from "react"
import { LeavePane } from "@/app/(protected)/settings/panes"

export const metadata: Metadata = {
  title: "Leave Laneway · Settings · Laneway",
}

export default function LeavePage() {
  return (
    <Suspense>
      <LeavePane path="/settings/leave" />
    </Suspense>
  )
}
