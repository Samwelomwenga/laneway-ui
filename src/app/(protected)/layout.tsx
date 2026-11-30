import { Suspense } from "react"
import { ProtectedProviders } from "@/app/(protected)/protected-providers"
import { AppSidebar } from "@/components/app-shell/app-sidebar"
import { UserMenu } from "@/components/app-shell/user-menu"
import { SidebarProvider } from "@/components/ui/sidebar"
import { fullName, verifySession } from "@/lib/auth/session"

export default function ProtectedLayout({ children }: LayoutProps<"/">) {
  return (
    <ProtectedProviders>
      <SidebarProvider>
        <AppSidebar
          boards={[]}
          footer={(
            <Suspense fallback={<div className="h-12 w-full" />}>
              <SignedInUserMenu />
            </Suspense>
          )}
        />
        {children}
      </SidebarProvider>
    </ProtectedProviders>
  )
}

async function SignedInUserMenu() {
  const profile = await verifySession()
  return profile && (
    <UserMenu user={{
      id: profile.id,
      fullName: fullName(profile),
      email: profile.email,
    }}
    />
  )
}
