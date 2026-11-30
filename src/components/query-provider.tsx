"use client"

import { QueryClientProvider } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { getQueryClient, setQueryRouter } from "@/lib/queries/client"

export function QueryProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const router = useRouter()
  const queryClient = getQueryClient()

  useEffect(() => {
    setQueryRouter(router)
  }, [router])

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
