"use client"

import type { WorkspaceSection } from "@/types/workspace"
import { Activity01Icon, ArrowLeft01Icon, ArrowRight01Icon, Logout03Icon, Mail01Icon, SlidersHorizontalIcon, UserGroupIcon } from "@hugeicons/core-free-icons"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Icon } from "@/components/icon"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import { initials } from "@/lib/members"
import { workspaceHref, workspaceSettingsHref } from "@/lib/routes"
import { cn } from "@/lib/utils"

type NavItem = { section: WorkspaceSection, label: string, icon: typeof SlidersHorizontalIcon }

const GENERAL: NavItem = { section: "general", label: "General", icon: SlidersHorizontalIcon }

const MEMBERS: NavItem = { section: "members", label: "Members", icon: UserGroupIcon }

const INVITES: NavItem = { section: "invites", label: "Invites", icon: Mail01Icon }

const ACTIVITY: NavItem = { section: "activity", label: "Activity", icon: Activity01Icon }

const LEAVE: NavItem = { section: "leave", label: "Leave workspace", icon: Logout03Icon }

type HeaderProps = Readonly<{
  workspaceId: string
  name: string | undefined
}>

export function WorkspaceSettingsHeader({ workspaceId, name }: HeaderProps) {
  return (
    <header className="flex items-center gap-3 px-list-gap py-3">
      <SidebarTrigger label="Workspace and boards" />
      {name === undefined
        ? <Skeleton className="size-9 shrink-0 rounded-full" />
        : (
            <Avatar aria-hidden className="size-9">
              <AvatarFallback className="bg-secondary text-meta">{initials(name)}</AvatarFallback>
            </Avatar>
          )}
      <div className="flex min-w-0 flex-1 flex-col">
        <h1 className="truncate text-title">{name ?? <Skeleton className="h-7 w-40" />}</h1>
        <p className="text-meta text-muted-foreground">Workspace settings</p>
      </div>
      <Button variant="ghost" className="max-sm:hidden" nativeButton={false} render={<Link href={workspaceHref(workspaceId)} />}>
        <Icon icon={ArrowLeft01Icon} />
        Boards
      </Button>
    </header>
  )
}

type FrameProps = Readonly<{
  workspaceId: string
  memberCount: number | undefined
  showInvites: boolean
  showActivity: boolean
  showLeave: boolean
  children: React.ReactNode
}>

export function WorkspaceSettingsFrame({ workspaceId, memberCount, showInvites, showActivity, showLeave, children }: FrameProps) {
  const pathname = usePathname()
  const index = workspaceSettingsHref(workspaceId)
  const onIndex = pathname === index
  const current = onIndex
    ? workspaceSettingsHref(workspaceId, "general")
    : pathname
  const groups = [
    {
      name: "Workspace",
      items: [
        GENERAL,
        MEMBERS,
        ...(showInvites
          ? [INVITES]
          : []),
        ...(showActivity
          ? [ACTIVITY]
          : []),
      ],
    },
    {
      name: "Danger",
      items: showLeave
        ? [LEAVE]
        : [],
    },
  ].filter(group => group.items.length > 0)

  return (
    <div className="mx-auto flex w-full max-w-240 gap-8 px-4 pt-4 pb-40 sm:px-6">
      <nav aria-label="Workspace settings" className={cn("w-56 shrink-0", onIndex ? "max-lg:w-full" : "max-lg:hidden")}>
        {groups.map(group => (
          <section key={group.name} className="mb-5">
            <h2 className="mb-1 px-3 text-meta text-muted-foreground">{group.name}</h2>
            <ul className="flex flex-col gap-1">
              {group.items.map(({ section, label, icon }) => {
                const href = workspaceSettingsHref(workspaceId, section)
                return (
                  <li key={section}>
                    <Link
                      href={href}
                      aria-current={current === href
                        ? "page"
                        : undefined}
                      className="flex h-control w-full items-center gap-2 rounded-control px-3 text-card-title outline-none hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring lg:aria-[current=page]:bg-sidebar-accent lg:aria-[current=page]:text-sidebar-accent-foreground"
                    >
                      <Icon icon={icon} size="nav" />
                      <span className="flex-1">{label}</span>
                      {section === "members" && memberCount !== undefined && (
                        <span className="text-meta text-muted-foreground tabular-nums">{memberCount}</span>
                      )}
                      <Icon icon={ArrowRight01Icon} className="lg:hidden" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </nav>
      <div className={cn("min-w-0 flex-1", onIndex && "max-lg:hidden")}>
        {!onIndex && (
          <Button variant="ghost" className="-ms-2 mb-2 lg:hidden" nativeButton={false} render={<Link href={index} />}>
            <Icon icon={ArrowLeft01Icon} />
            Workspace settings
          </Button>
        )}
        {children}
      </div>
    </div>
  )
}
