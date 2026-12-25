import type { Metadata } from "next"
import { DeleteAccountForm } from "@/app/(public)/delete-account/delete-account-form"
import { DeleteAccountEdge } from "@/components/deletion/delete-account-edge"

export const metadata: Metadata = {
  title: "Delete your account · Laneway",
}

export default function DeleteAccountPage() {
  return (
    <DeleteAccountEdge>
      <DeleteAccountForm />
    </DeleteAccountEdge>
  )
}
