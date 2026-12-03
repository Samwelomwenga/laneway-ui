"use client"

import type { BoardCallbacks } from "@/components/board/board"
import type { BoardRole } from "@/lib/members"
import type { BoardLabel, BoardListData, BoardMember, CheckItem, Viewer } from "@/types/board"
import { Share08Icon } from "@hugeicons/core-free-icons"
import { useRef, useState } from "react"
import { Board } from "@/components/board/board"
import { ObserverNote } from "@/components/board/observer-note"
import { Icon } from "@/components/icon"
import { MemberStack } from "@/components/members/member-stack"
import { MembersPanel } from "@/components/members/members-panel"
import { Button } from "@/components/ui/button"
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar"
import { boardAdmins, mayAddMembers, mayEditBoard } from "@/lib/members"

type BoardScreenProps = Readonly<BoardCallbacks & {
  name: string
  lists: BoardListData[]
  labels: BoardLabel[]
  cardDetails?: Record<string, CheckItem[]>
  viewer: Viewer
  members: BoardMember[] | undefined
  membersNotice?: React.ReactNode
  onChangeRole?: (memberId: string, role: BoardRole) => void
}>

export function BoardScreen({ name, viewer, members, membersNotice, onChangeRole, ...board }: BoardScreenProps) {
  const [panelOpen, setPanelOpen] = useState(false)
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
        <h1 className="min-w-0 flex-1 truncate text-title">{name}</h1>
        {membersNotice}
        {members && <MemberStack members={members} expanded={panelOpen} onOpen={() => setPanelOpen(true)} />}
        {members && mayAddMembers(viewer) && (
          <Button variant="secondary" className="max-sm:w-control max-sm:px-0" onClick={() => setPanelOpen(true)}>
            <Icon icon={Share08Icon} />
            <span className="max-sm:sr-only">Share</span>
          </Button>
        )}
      </header>
      <div className="flex min-h-0 flex-1">
        <div ref={boardColumnRef} tabIndex={-1} className="flex min-h-0 min-w-0 flex-1 flex-col outline-none">
          {!mayEditBoard(viewer) && !noteDismissed && (
            <ObserverNote
              viewer={viewer}
              admins={boardAdmins(members ?? [])}
              onDismiss={dismissNote}
            />
          )}
          <Board {...board} />
        </div>
        <div ref={panelSlotRef} className="flex shrink-0 max-lg:hidden" />
      </div>
      {members && (
        <MembersPanel
          open={panelOpen}
          members={members}
          viewer={viewer}
          panelSlot={panelSlotRef}
          onOpenChange={setPanelOpen}
          onChangeRole={onChangeRole}
        />
      )}
    </SidebarInset>
  )
}
