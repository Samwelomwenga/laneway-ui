"use client"

import { useHydrated } from "@/hooks/use-hydrated"

type ClientOnlyProps = Readonly<{
  /** What the server render and hydration show. */
  fallback: React.ReactNode
  children: React.ReactNode
}>

export function ClientOnly({ fallback, children }: ClientOnlyProps): React.ReactNode {
  return useHydrated()
    ? children
    : fallback
}
