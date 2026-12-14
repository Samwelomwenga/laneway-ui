"use client"

import type { BoardCallbacks } from "@/components/board/board"
import type { InviteListProps } from "@/components/members/invite-list"
import type { BoardListData, BoardMember, MemberEdits, Viewer } from "@/types/board"
import type { MenuDot } from "@/types/copies"
import type { Adding } from "@/types/people"
import type { BoardMenuRow } from "@/types/side-panel"
import { MoreHorizontalIcon, Share08Icon, UserGroupIcon } from "@hugeicons/core-free-icons"
import { useRef, useState } from "react"
import { ArchivedBanner } from "@/components/board/archived-banner"
import { Board } from "@/components/board/board"
import { BoardTitle } from "@/components/board/board-title"
import { ObserverNote } from "@/components/board/observer-note"
import { Icon } from "@/components/icon"
import { MemberStack } from "@/components/members/member-stack"
import { PeopleView } from "@/components/members/people-view"
import { BoardMenu } from "@/components/side-panel/board-menu"
import { SidePanel } from "@/components/side-panel/side-panel"
import { Button } from "@/components/ui/button"
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

type BoardScreenProps = Readonly<BoardCallbacks & {
  memberEdits?: MemberEdits
  allMembersLoaded?: boolean
  name: string
  onRename?: (name: string) => void
  lists: BoardListData[]
  onOpenCard?: (cardId: string) => void
  viewer: Viewer
  members: BoardMember[] | undefined
  membersNotice?: React.ReactNode
  panel: string | null
  onPanelChange: (panel: string | null) => void
  menuRows?: BoardMenuRow[]
  menuJobs?: React.ReactNode
  menuDot?: MenuDot
  observerNote?: string
  archived?: React.ComponentProps<typeof ArchivedBanner>
  adding?: Adding
  invites?: InviteListProps
  onJoin?: () => void
  joining?: boolean
}>

export const MENU_PANEL = "menu"
const PEOPLE = "people"

const DOTS = {
  running: { className: "bg-muted-foreground animate-pulse motion-reduce:animate-none", label: ", a copy is running" },
  finished: { className: "bg-success", label: ", a copy finished" },
} as const satisfies Record<MenuDot, object>

export function BoardScreen({ name, onRename, viewer, members, membersNotice, memberEdits, allMembersLoaded = true, panel, onPanelChange, menuRows = [], menuJobs, menuDot, observerNote, archived, adding, invites, onJoin, joining = false, ...board }: BoardScreenProps) {
  const rows: BoardMenuRow[] = [
    {
      id: PEOPLE,
      label: "People",
      icon: UserGroupIcon,
      available: members !== undefined,
      view: members && (
        <PeopleView
          members={members}
          allMembersLoaded={allMembersLoaded}
          viewer={viewer}
          adding={adding}
          invites={invites}
          {...memberEdits}
        />
      ),
    },
    ...menuRows,
  ].filter(row => row.available)
  const panelOpen = panel === MENU_PANEL || rows.some(row => row.id === panel)
  const [shownPanel, setShownPanel] = useState(panel)
  if (panelOpen && panel !== shownPanel) {
    setShownPanel(panel)
  }
  const openRow = rows.find(row => row.id === shownPanel)
  const [noteDismissed, setNoteDismissed] = useState(false)
  const panelSlotRef = useRef<HTMLDivElement>(null)
  const boardColumnRef = useRef<HTMLDivElement>(null)

  function dismissNote() {
    setNoteDismissed(true)
    const column = boardColumnRef.current
    const firstCard = column?.querySelector<HTMLElement>("[data-card-open]")
    ;(firstCard ?? column)?.focus()
  }

  return (
    <SidebarInset>
      <header className="flex items-center gap-2 px-list-gap py-3">
        <SidebarTrigger label="Workspace and boards" />
        <BoardTitle name={name} onRename={onRename} />
        {membersNotice}
        {members && <MemberStack members={members} label="Board members" aria-expanded={panel === PEOPLE} onClick={() => onPanelChange(PEOPLE)} />}
        {onJoin && (
          <Button disabled={joining} onClick={onJoin}>{joining ? "Joining…" : "Join board"}</Button>
        )}
        {members && adding && (
          <Button variant="secondary" className="max-sm:w-control max-sm:px-0" onClick={() => onPanelChange(PEOPLE)}>
            <Icon icon={Share08Icon} />
            <span className="max-sm:sr-only">Share</span>
          </Button>
        )}
        <Button variant="ghost" size="icon" className="relative" aria-expanded={panelOpen && panel !== PEOPLE} onClick={() => onPanelChange(MENU_PANEL)}>
          <Icon icon={MoreHorizontalIcon} />
          {menuDot && <span data-dot={menuDot} className={cn("absolute end-1 top-1 size-2 rounded-full", DOTS[menuDot].className)} />}
          <span className="sr-only">{`Board menu${menuDot ? DOTS[menuDot].label : ""}`}</span>
        </Button>
      </header>
      <div className="flex min-h-0 flex-1">
        <div ref={boardColumnRef} tabIndex={-1} className="flex min-h-0 min-w-0 flex-1 flex-col outline-none">
          {archived && <ArchivedBanner {...archived} />}
          {observerNote !== undefined && !noteDismissed && (
            <ObserverNote text={observerNote} onDismiss={dismissNote} />
          )}
          <Board {...board} />
        </div>
        <div ref={panelSlotRef} className="flex shrink-0 max-lg:hidden" />
      </div>
      <SidePanel
        open={panelOpen}
        title={openRow?.label ?? "Board menu"}
        onBack={openRow && (() => onPanelChange(MENU_PANEL))}
        onOpenChange={(open) => {
          if (!open)
            onPanelChange(null)
        }}
        panelSlot={panelSlotRef}
      >
        {openRow?.view ?? <BoardMenu rows={rows} onOpen={onPanelChange} jobs={menuJobs} />}
      </SidePanel>
    </SidebarInset>
  )
}
