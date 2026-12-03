"use client"

import type { Paging } from "@/components/scroll-sentinel"
import { Add01Icon, DashboardSquare01Icon } from "@hugeicons/core-free-icons"
import Link from "next/link"
import { Icon } from "@/components/icon"
import { ScrollSentinel } from "@/components/scroll-sentinel"
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"

export type SidebarBoard = { id: string, name: string, href: string }

type BoardsGroupProps = Readonly<{
  boards: SidebarBoard[]
  currentBoardId?: string
  /** Shown as "Boards · N". Leave it out while a filter narrows the list. */
  count?: number
  pending?: boolean
  paging?: Paging
  /** Leave it out to hide "New board". */
  onCreate?: () => void
  notice?: React.ReactNode
}>

export function BoardsGroup({ boards, currentBoardId, count, pending = false, paging, onCreate, notice }: BoardsGroupProps) {
  const { setOpenMobile } = useSidebar()
  return (
    <SidebarGroup>
      <SidebarGroupLabel>
        Boards
        {count !== undefined && ` · ${count}`}
      </SidebarGroupLabel>
      {notice}
      <SidebarMenu>
        {pending && Array.from({ length: 4 }, (_, index) => <li key={index}><Skeleton className="mx-2.5 my-1 h-6" /></li>)}
        {boards.map((board) => {
          const current = board.id === currentBoardId
          return (
            <SidebarMenuItem key={board.id}>
              <SidebarMenuButton
                isActive={current}
                render={<Link href={board.href} aria-current={current ? "page" : undefined} onClick={() => setOpenMobile(false)} />}
              >
                <Icon icon={DashboardSquare01Icon} size="nav" className="shrink-0" />
                <span>{board.name}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )
        })}
        {paging?.isFetchingNextPage === true && <li><Skeleton className="mx-2.5 my-1 h-6" /></li>}
        {paging && <li><ScrollSentinel {...paging} /></li>}
        {onCreate && (
          <SidebarMenuItem>
            <SidebarMenuButton
              className="text-muted-foreground"
              onClick={() => {
                setOpenMobile(false)
                onCreate()
              }}
            >
              <Icon icon={Add01Icon} size="nav" />
              <span>New board</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )}
      </SidebarMenu>
    </SidebarGroup>
  )
}
