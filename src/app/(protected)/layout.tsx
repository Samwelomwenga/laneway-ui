import { Suspense } from "react"
import { SessionWatch } from "@/app/(protected)/session-watch"
import { AppSidebar } from "@/components/app-shell/app-sidebar"
import { SignedInUserMenu, UserMenuSkeleton } from "@/components/app-shell/user-menu"
import { SidebarProvider } from "@/components/ui/sidebar"

export default function ProtectedLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SessionWatch />
      <SidebarProvider>
        <AppSidebar
          boards={[]}
          footer={(
            <Suspense fallback={<UserMenuSkeleton />}>
              <SignedInUserMenu />
            </Suspense>
          )}
        />
        {children}
      </SidebarProvider>
    </>
  )
}
