import { SettingsFrame } from "@/app/(protected)/settings/settings-frame"
import { SignInBlockBanner, SignInBlockProvider } from "@/app/(protected)/settings/sign-in-block"
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar"

export default function SettingsLayout({ children }: LayoutProps<"/settings">) {
  return (
    <SidebarInset>
      <SignInBlockProvider>
        <header className="flex items-center gap-2 px-list-gap py-3">
          <SidebarTrigger label="Workspace and boards" />
          <h1 className="min-w-0 flex-1 truncate text-title">Settings</h1>
        </header>
        <SignInBlockBanner />
        <div className="flex-1 overflow-y-auto">
          <SettingsFrame>{children}</SettingsFrame>
        </div>
      </SignInBlockProvider>
    </SidebarInset>
  )
}
