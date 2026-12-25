import type { Metadata } from "next"
import { Suspense } from "react"
import { DownloadDataFirst, LeavePane } from "@/app/(protected)/settings/panes"

export const metadata: Metadata = {
  title: "Leave Laneway · Settings · Laneway",
}

export default function LeavePage() {
  return (
    <Suspense>
      <LeavePane beforeForm={<DownloadDataFirst />} />
    </Suspense>
  )
}
