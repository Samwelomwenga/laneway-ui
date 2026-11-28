import { PublicProviders } from "@/app/(public)/public-providers"

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return <PublicProviders>{children}</PublicProviders>
}
