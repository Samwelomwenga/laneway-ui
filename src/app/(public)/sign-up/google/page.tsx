import type { Metadata } from "next"
import { GoogleSignUp } from "@/app/(public)/sign-up/google/google-sign-up"
import { SplitEdge } from "@/components/split-edge"

export const metadata: Metadata = {
  title: "Almost done · Laneway",
}

export default function GoogleSignUpPage() {
  return (
    <SplitEdge eyebrow="Boards, lists, cards" headline="One more step and you're in.">
      <GoogleSignUp />
    </SplitEdge>
  )
}
