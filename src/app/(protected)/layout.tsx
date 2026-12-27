import { Suspense } from "react"
import { CopyJobWatch } from "@/app/(protected)/copy-job-watch"
import { DeletionGate } from "@/app/(protected)/deletion-gate"
import { LostChangesWatch } from "@/app/(protected)/lost-changes-watch"
import { SessionWatch } from "@/app/(protected)/session-watch"
import { TermsGate } from "@/app/(protected)/terms-gate"
import { AppSidebar } from "@/components/app-shell/app-sidebar"
import { SignedInUserMenu, UserMenuSkeleton } from "@/components/app-shell/user-menu"
import { WorkspaceSidebar } from "@/components/app-shell/workspace-sidebar"
import { CreateDialogs } from "@/components/create/create-dialogs"
import { SidebarProvider } from "@/components/ui/sidebar"

export default function ProtectedLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SessionWatch />
      <LostChangesWatch />
      <DeletionGate>
        <TermsGate>
          <Suspense>
            <CopyJobWatch />
          </Suspense>
          <SidebarProvider>
            <Suspense fallback={<AppSidebar footer={<UserMenuSkeleton />} />}>
              <WorkspaceSidebar
                footer={(
                  <Suspense fallback={<UserMenuSkeleton />}>
                    <SignedInUserMenu />
                  </Suspense>
                )}
              />
            </Suspense>
            {children}
            <Suspense>
              <CreateDialogs />
            </Suspense>
          </SidebarProvider>
        </TermsGate>
      </DeletionGate>
    </>
  )
}
