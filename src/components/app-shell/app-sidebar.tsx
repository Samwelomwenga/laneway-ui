import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from "@/components/ui/sidebar"

type AppSidebarProps = Readonly<{
  switcher?: React.ReactNode
  children?: React.ReactNode
  footer?: React.ReactNode
}>

export function AppSidebar({ switcher, children, footer }: AppSidebarProps) {
  return (
    <Sidebar label="Workspace and boards">
      <SidebarHeader className="flex-col items-stretch">
        <p className="px-2.5 text-meta text-muted-foreground">Laneway</p>
        {switcher}
      </SidebarHeader>
      <SidebarContent>{children}</SidebarContent>
      {footer !== undefined && <SidebarFooter>{footer}</SidebarFooter>}
    </Sidebar>
  )
}
