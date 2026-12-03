"use client"

import type { Paging } from "@/components/scroll-sentinel"
import type { WorkspaceItem } from "@/types/workspace"
import { Add01Icon, ArrowDown01Icon, Tick02Icon } from "@hugeicons/core-free-icons"
import { useState } from "react"
import { Icon } from "@/components/icon"
import { ScrollSentinel } from "@/components/scroll-sentinel"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { initials } from "@/lib/members"

type WorkspaceSwitcherProps = Readonly<{
  workspaces: WorkspaceItem[]
  current: WorkspaceItem | undefined
  /** What the trigger reads with no current workspace. */
  placeholder: string
  onPick: (workspaceId: string) => void
  onCreate: () => void
  notice?: React.ReactNode
} & Paging>

function Disc({ name }: Readonly<{ name: string }>) {
  return (
    <Avatar aria-hidden>
      <AvatarFallback className="bg-secondary text-meta">{initials(name)}</AvatarFallback>
    </Avatar>
  )
}

export function WorkspaceSwitcher({ workspaces, current, placeholder, onPick, onCreate, notice, ...paging }: WorkspaceSwitcherProps) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="secondary" className="h-auto justify-start gap-2 py-2 text-start" />}>
        {current && <Disc name={current.name} />}
        <span className="min-w-0 flex-1 truncate text-heading">{current?.name ?? placeholder}</span>
        <Icon icon={ArrowDown01Icon} />
        <span className="sr-only">, switch workspace</span>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 gap-2 p-2">
        <PopoverTitle className="px-2 pt-1 text-meta text-muted-foreground">Switch workspace</PopoverTitle>
        {notice}
        <ul className="flex max-h-80 flex-col gap-0.5 overflow-y-auto">
          {workspaces.map((workspace) => {
            const selected = workspace.id === current?.id
            return (
              <li key={workspace.id}>
                <button
                  type="button"
                  aria-current={selected ? "true" : undefined}
                  className="flex w-full items-center gap-2.5 rounded-control px-2 py-1.5 text-start hover:bg-accent aria-current:bg-sidebar-accent aria-current:text-sidebar-accent-foreground"
                  onClick={() => {
                    setOpen(false)
                    onPick(workspace.id)
                  }}
                >
                  <Disc name={workspace.name} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-card-title">{workspace.name}</span>
                    {workspace.boardOnly && <span className="text-meta text-muted-foreground">On a board only</span>}
                  </span>
                  {selected && <Icon icon={Tick02Icon} />}
                </button>
              </li>
            )
          })}
          {paging.isFetchingNextPage && <li><Skeleton className="m-2 h-8" /></li>}
          <li><ScrollSentinel {...paging} /></li>
        </ul>
        <Button
          variant="ghost"
          className="justify-start border-t pt-2"
          onClick={() => {
            setOpen(false)
            onCreate()
          }}
        >
          <Icon icon={Add01Icon} />
          Create workspace
        </Button>
      </PopoverContent>
    </Popover>
  )
}
