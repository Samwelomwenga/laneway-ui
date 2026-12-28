import type { Metadata } from "next"
import { GoogleSignUp } from "@/app/(public)/sign-up/google/google-sign-up"

export const metadata: Metadata = {
  title: "Almost done · Laneway",
}

export default function GoogleSignUpPage() {
  return <GoogleSignUp />
}
