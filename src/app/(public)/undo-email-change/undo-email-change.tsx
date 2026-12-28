"use client"

import { useState } from "react"
import { DeadUndoLink, OldEmailTaken, UnreadUndoLink } from "@/app/(public)/undo-email-change/undo-outcomes"
import { UndoWithGoogle } from "@/app/(public)/undo-email-change/undo-with-google"
import { UndoWithPassword } from "@/app/(public)/undo-email-change/undo-with-password"
import { UndoneWithGoogle } from "@/app/(public)/undo-email-change/undone-with-google"
import { linkTokenKey, useLinkToken } from "@/components/email-link/use-link-token"
import { NO_GOOGLE_RETURN, useGoogleReturn } from "@/hooks/use-google-return"

export function UndoEmailChange() {
  const token = useLinkToken()
  const { googleReturn: latestReturn } = useGoogleReturn()
  const [firstReturn] = useState(latestReturn)
  const openedAnotherLink = token.state === "present" && token.opening > 1
  const googleReturn = openedAnotherLink
    ? NO_GOOGLE_RETURN
    : firstReturn
  const openingKey = linkTokenKey(token)

  if (googleReturn.undone) {
    return <UndoneWithGoogle />
  }
  if (googleReturn.error === "linkExpired") {
    return <DeadUndoLink proof="google" focus />
  }
  if (googleReturn.error === "emailTaken") {
    return <OldEmailTaken focus />
  }
  if (token.state === "unread") {
    return <UnreadUndoLink />
  }
  return token.state === "present" && token.proof === "google"
    ? <UndoWithGoogle key={openingKey} token={token.value} googleReturn={googleReturn} />
    : <UndoWithPassword key={openingKey} token={token} />
}
