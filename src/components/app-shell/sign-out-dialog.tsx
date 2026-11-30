"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { signOut } from "@/app/(protected)/actions"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { postAuthMessage } from "@/lib/auth/broadcast"
import { FALLBACK_ERROR_COPY } from "@/lib/auth/error-copy"

type SignOutDialogProps = Readonly<{
  open: boolean
  onOpenChange: (open: boolean) => void
}>

export function SignOutDialog({ open, onOpenChange }: SignOutDialogProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [signingOut, startSigningOut] = useTransition()
  const [failed, setFailed] = useState(false)

  function confirm() {
    setFailed(false)
    startSigningOut(async () => {
      const result = await signOut()
      if (result.status === "failed") {
        setFailed(true)
        return
      }
      queryClient.clear()
      postAuthMessage({ type: "signed-out", reason: "signed-out" })
      startSigningOut(() => router.replace("/signed-out"))
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!signingOut) {
          setFailed(false)
          onOpenChange(next)
        }
      }}
    >
      <DialogContent closeClassName={signingOut ? "invisible" : undefined}>
        <DialogTitle>Sign out?</DialogTitle>
        <DialogDescription className="mt-2 text-body">
          You'll need your password to sign in again on this device. Your other devices stay signed in.
        </DialogDescription>
        {failed && (
          <p role="alert" className="mt-4 text-body text-destructive">
            {FALLBACK_ERROR_COPY}
          </p>
        )}
        <div className="mt-7 flex justify-end gap-2">
          <Button variant="ghost" disabled={signingOut} onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={signingOut} onClick={confirm}>{signingOut ? "Signing out…" : "Sign out"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
