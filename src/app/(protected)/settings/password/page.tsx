import type { Metadata } from "next"
import { Suspense } from "react"
import { PasswordPane } from "@/app/(protected)/settings/panes"

export const metadata: Metadata = {
  title: "Password · Settings · Laneway",
}

export default function PasswordPage() {
  return (
    <Suspense>
      <PasswordPane path="/settings/password" />
    </Suspense>
  )
}
