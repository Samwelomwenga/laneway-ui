import { notFound } from "next/navigation"
import { SpecimenImages } from "@/app/specimen/specimen-images"
import { requireEnv } from "@/lib/env"

export default function SpecimenLayout({ children }: LayoutProps<"/specimen">): React.ReactNode {
  if (requireEnv("NODE_ENV") === "production") {
    notFound()
  }
  return <SpecimenImages>{children}</SpecimenImages>
}
