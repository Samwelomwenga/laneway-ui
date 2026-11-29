"use client"

import { useEffect } from "react"
import { registerUnsaved } from "@/lib/auth/unsaved"

export function useUnsaved(name: string | null): void {
  useEffect(() => {
    if (name === null) {
      return
    }
    return registerUnsaved(name)
  }, [name])
}
