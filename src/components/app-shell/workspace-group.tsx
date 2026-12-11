"use client"

import { Settings01Icon, UserGroupIcon } from "@hugeicons/core-free-icons"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useId } from "react"
import { Icon } from "@/components/icon"
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar"
import { workspaceSettingsHref } from "@/lib/routes"

type WorkspaceGroupProps = Readonly<{
  workspaceId: string
  memberCount: number
}>

export function WorkspaceGroup({ workspaceId, memberCount }: WorkspaceGroupProps) {
  const labelId = useId()
  const pathname = usePathname()
  const { setOpenMobile } = useSidebar()
  const settings = workspaceSettingsHref(workspaceId)
  const members = workspaceSettingsHref(workspaceId, "members")
  const onMembers = pathname === members
  const links = [
    {
      href: members,
      label: "Members",
      icon: UserGroupIcon,
      current: onMembers,
      count: memberCount,
    },
    {
      href: settings,
      label: "Settings",
      icon: Settings01Icon,
      current: !onMembers && pathname.startsWith(settings),
    },
  ]

  return (
    <SidebarGroup aria-labelledby={labelId}>
      <SidebarGroupLabel id={labelId}>Workspace</SidebarGroupLabel>
      <SidebarMenu>
        {links.map(link => (
          <SidebarMenuItem key={link.label}>
            <SidebarMenuButton
              isActive={link.current}
              render={<Link href={link.href} aria-current={link.current ? "page" : undefined} onClick={() => setOpenMobile(false)} />}
            >
              <Icon icon={link.icon} size="nav" className="shrink-0" />
              <span className="flex-1">{link.label}</span>
              {link.count !== undefined && <span className="text-meta text-muted-foreground tabular-nums">{link.count}</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  )
}
