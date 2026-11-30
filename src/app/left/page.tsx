import type { Metadata } from "next"
import { LeftScreen } from "@/components/edge-screen"

export const metadata: Metadata = {
  title: "You've left Laneway · Laneway",
}

export default function LeftPage() {
  return <LeftScreen />
}
