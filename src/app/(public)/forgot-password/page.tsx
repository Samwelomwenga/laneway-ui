import type { Metadata } from "next"
import { ForgotPasswordForm } from "@/app/(public)/forgot-password/forgot-password-form"
import { SplitEdge } from "@/components/split-edge"

export const metadata: Metadata = {
  title: "Forgot your password · Laneway",
}

export default function ForgotPasswordPage() {
  return (
    <SplitEdge eyebrow="Boards, lists, cards" headline="It happens. Let's get you back to your boards.">
      <ForgotPasswordForm />
    </SplitEdge>
  )
}
