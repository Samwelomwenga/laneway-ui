import type { Metadata } from "next"
import { Suspense } from "react"
import { PasswordAndGooglePane } from "@/app/(protected)/settings/panes"

export const metadata: Metadata = {
  title: "Password and Google · Settings · Laneway",
}

export default function PasswordPage() {
  return (
    <Suspense>
      <PasswordAndGooglePane />
    </Suspense>
  )
}
