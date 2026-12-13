"use client"

import { ContentUrlContext } from "@/components/api-image"

function stubUrl() {
  return "/specimen/cover.svg"
}

export function SpecimenImages({ children }: Readonly<{ children: React.ReactNode }>) {
  return <ContentUrlContext value={stubUrl}>{children}</ContentUrlContext>
}
