"use client"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { apiErrorCopy } from "@/hooks/use-api-error"
import { useSignOut } from "@/hooks/use-auth"

type SignOutDialogProps = Readonly<{
  open: boolean
  onOpenChange: (open: boolean) => void
}>

export function SignOutDialog({ open, onOpenChange }: SignOutDialogProps) {
  const signOut = useSignOut()
  const signingOut = signOut.isPending || signOut.isSuccess

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!signingOut) {
          signOut.reset()
          onOpenChange(next)
        }
      }}
    >
      <DialogContent closeClassName={signingOut ? "invisible" : undefined}>
        <DialogTitle>Sign out?</DialogTitle>
        <DialogDescription className="mt-2 text-body">
          You'll need your password to sign in again on this device. Your other devices stay signed in.
        </DialogDescription>
        {signOut.error !== null && (
          <p role="alert" className="mt-4 text-body text-destructive">
            {apiErrorCopy(signOut.error)}
          </p>
        )}
        <div className="mt-7 flex justify-end gap-2">
          <Button variant="ghost" disabled={signingOut} onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={signingOut} onClick={() => signOut.mutate()}>{signingOut ? "Signing out…" : "Sign out"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
