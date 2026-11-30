import type { Metadata } from "next"
import { SignedOutScreen } from "@/components/edge-screen"

export const metadata: Metadata = {
  title: "Signed out · Laneway",
}

export default function SignedOutPage() {
  return <SignedOutScreen />
}
