import { Suspense } from "react"
import { SessionWatch } from "@/app/(protected)/session-watch"
import { AppSidebar } from "@/components/app-shell/app-sidebar"
import { UserMenu } from "@/components/app-shell/user-menu"
import { SidebarProvider } from "@/components/ui/sidebar"
import { fullName, verifySession } from "@/lib/auth/session"

export default function ProtectedLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SessionWatch />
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
    </>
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
