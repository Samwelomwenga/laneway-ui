import type { Metadata } from "next"
import { ConfirmDeletion } from "@/app/(public)/delete-account/confirm/confirm-deletion"
import { DeleteAccountEdge } from "@/components/deletion/delete-account-edge"

export const metadata: Metadata = {
  title: "Confirm account deletion · Laneway",
}

export default function ConfirmDeletionPage() {
  return (
    <DeleteAccountEdge>
      <ConfirmDeletion />
    </DeleteAccountEdge>
  )
}
