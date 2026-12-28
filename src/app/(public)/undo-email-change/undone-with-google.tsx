"use client"

import { useEffect } from "react"
import { GoogleButton } from "@/components/auth/google-button"
import { LinkEdge } from "@/components/email-link/link-edge"
import { endBrowserSessionUnlessLive } from "@/hooks/use-auth"

export function UndoneWithGoogle() {
  useEffect(() => {
    void endBrowserSessionUnlessLive()
  }, [])

  return (
    <LinkEdge
      phase="done"
      focus
      title="Your email is back"
      description="We signed everyone out. Sign in with Google."
    >
      <GoogleButton returnTo="/" />
    </LinkEdge>
  )
}
