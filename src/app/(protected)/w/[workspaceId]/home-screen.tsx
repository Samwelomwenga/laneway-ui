"use client"

import type { Paging } from "@/components/scroll-sentinel"
import type { ArchiveFilter, BoardVisibility } from "@/types/api/board"
import type { BoardSummary } from "@/types/board"
import { Add01Icon, Search01Icon } from "@hugeicons/core-free-icons"
import Link from "next/link"
import { useEffect, useRef } from "react"
import { Icon } from "@/components/icon"
import { Mascot } from "@/components/mascot"
import { ScrollSentinel } from "@/components/scroll-sentinel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { VISIBILITY_ICON } from "@/components/visibility-icon"
import { ARCHIVE_FILTERS, BOARD_VISIBILITIES } from "@/hooks/use-board-filters"
import { boardHref } from "@/lib/routes"

const SEARCH_DELAY_MS = 300

const ARCHIVED_LABEL: Record<ArchiveFilter, string> = { Exclude: "Active", Only: "Archived", Include: "All" }

type HomeFilters = {
  searchTerm: string
  archived: ArchiveFilter
  visibility: BoardVisibility | null
}

type HomeHeaderProps = Readonly<{
  name: React.ReactNode
  count: number | undefined
  filtered: boolean
  /** Leave it out to hide "New board". */
  onCreate?: () => void
}>

export function HomeHeader({ name, count, filtered, onCreate }: HomeHeaderProps) {
  return (
    <header className="flex flex-wrap items-end gap-x-3 gap-y-2 px-list-gap pt-3 pb-4">
      <SidebarTrigger label="Workspace and boards" className="self-center" />
      <div className="flex min-w-0 flex-1 flex-col">
        <h1 className="truncate text-title">{name}</h1>
        <p className="text-meta text-muted-foreground">{count !== undefined && boardCount(count, filtered)}</p>
      </div>
      {onCreate && (
        <Button onClick={onCreate}>
          <Icon icon={Add01Icon} />
          New board
        </Button>
      )}
    </header>
  )
}

function boardCount(count: number, filtered: boolean): string {
  const noun = count === 1
    ? "board"
    : "boards"
  return filtered
    ? `${count} matching ${noun}`
    : `${count} ${noun}`
}

type BoardGridProps = Readonly<{
  workspaceId: string
  boards: BoardSummary[] | undefined
  filters: HomeFilters
  filtered: boolean
  /** Shows in place of the grid when the workspace has no active boards. */
  emptyWorkspace: React.ReactNode
  /** Changes when the filters clear, so the search box empties. */
  clearCount: number
  paging: Paging
  onFilter: (changes: Partial<HomeFilters>) => void
  onClear: () => void
}>

export function BoardGrid({ workspaceId, boards, filters, filtered, emptyWorkspace, clearCount, paging, onFilter, onClear }: BoardGridProps) {
  return (
    <Tabs
      value={filters.archived}
      onValueChange={(value) => {
        const archived = ARCHIVE_FILTERS.find(filter => filter === value)
        if (archived !== undefined) {
          onFilter({ archived })
        }
      }}
      className="gap-4 px-list-gap pb-24"
    >
      <div className="flex flex-col gap-3 border-b sm:flex-row sm:items-end sm:justify-between">
        <TabsList variant="line" aria-label="Archived" className="-mb-px">
          {ARCHIVE_FILTERS.map(value => <TabsTrigger key={value} value={value}>{ARCHIVED_LABEL[value]}</TabsTrigger>)}
        </TabsList>
        <SearchField key={clearCount} initial={filters.searchTerm} onSearch={searchTerm => onFilter({ searchTerm })} />
      </div>
      <TabsContent value={filters.archived} className="flex flex-col gap-4">
        <div role="group" aria-label="Visibility" className="-mx-list-gap flex gap-2 overflow-x-auto px-list-gap">
          <VisibilityChip pressed={filters.visibility === null} onPress={() => onFilter({ visibility: null })}>All</VisibilityChip>
          {BOARD_VISIBILITIES.map(visibility => (
            <VisibilityChip key={visibility} pressed={filters.visibility === visibility} onPress={() => onFilter({ visibility })}>
              <Icon icon={VISIBILITY_ICON[visibility]} size="meta" />
              {visibility}
            </VisibilityChip>
          ))}
        </div>
        {boards?.length === 0 && !filtered && emptyWorkspace}
        {boards?.length === 0 && filtered && (
          <p className="py-8 text-body text-muted-foreground">
            Nothing matches.
            {" "}
            <Button variant="link" size="inline" onClick={onClear}>Clear filters</Button>
          </p>
        )}
        <ul aria-label="Boards" className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]">
          {boards === undefined && <TileSkeletons count={8} />}
          {boards?.map(board => (
            <li key={board.id}>
              <BoardTile workspaceId={workspaceId} board={board} />
            </li>
          ))}
          {paging.isFetchingNextPage && <TileSkeletons count={4} />}
        </ul>
        <ScrollSentinel {...paging} />
      </TabsContent>
    </Tabs>
  )
}

function SearchField({ initial, onSearch }: Readonly<{ initial: string, onSearch: (searchTerm: string) => void }>) {
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timerRef.current), [])
  return (
    <div className="relative mb-2 sm:w-64">
      <Label htmlFor="board-search" className="sr-only">Search boards</Label>
      <Icon icon={Search01Icon} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <Input
        id="board-search"
        type="search"
        placeholder="Search"
        className="ps-9"
        defaultValue={initial}
        onChange={(event) => {
          const searchTerm = event.target.value
          clearTimeout(timerRef.current)
          timerRef.current = setTimeout(onSearch, SEARCH_DELAY_MS, searchTerm)
        }}
      />
    </div>
  )
}

function VisibilityChip({ pressed, onPress, children }: Readonly<{ pressed: boolean, onPress: () => void, children: React.ReactNode }>) {
  return (
    <Badge
      variant={pressed
        ? "secondary"
        : "outline"}
      render={<button type="button" aria-pressed={pressed} />}
      className="aria-pressed:bg-sidebar-accent aria-pressed:text-sidebar-accent-foreground"
      onClick={onPress}
    >
      {children}
    </Badge>
  )
}

function BoardTile({ workspaceId, board }: Readonly<{ workspaceId: string, board: BoardSummary }>) {
  return (
    <Link
      href={boardHref(workspaceId, board.id)}
      className="relative flex h-28 flex-col justify-end rounded-list bg-list p-3 transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span className="absolute end-3 top-3 text-muted-foreground" title={board.visibility}>
        <Icon icon={VISIBILITY_ICON[board.visibility]} size="meta" />
      </span>
      <span className="line-clamp-2 text-heading">{board.name}</span>
      <span className="text-meta text-muted-foreground">
        {board.isArchived
          ? `Archived · ${board.visibility}`
          : board.visibility}
      </span>
    </Link>
  )
}

function TileSkeletons({ count }: Readonly<{ count: number }>) {
  return Array.from({ length: count }, (_, index) => <li key={index}><Skeleton className="h-28 rounded-list" /></li>)
}

export function HomeSkeleton() {
  return (
    <>
      <HomeHeader name={<Skeleton className="h-7 w-40" />} count={undefined} filtered={false} />
      <ul aria-label="Boards" className="grid grid-cols-2 gap-3 px-list-gap sm:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]">
        <TileSkeletons count={8} />
      </ul>
    </>
  )
}

/** Leave out `onCreate` to hide the create button. */
export function EmptyWorkspace({ onCreate }: Readonly<{ onCreate?: () => void }>) {
  return (
    <Empty className="w-auto rounded-list bg-list">
      <EmptyHeader>
        <EmptyMedia>
          <Mascot expression="pointing" toward="right" size="small" />
        </EmptyMedia>
        <EmptyTitle>Nothing on the shelf</EmptyTitle>
        <EmptyDescription>
          This workspace has no boards.
          {onCreate && " The \"New board\" button up top makes one."}
        </EmptyDescription>
      </EmptyHeader>
      {onCreate && (
        <EmptyContent>
          <Button variant="secondary" onClick={onCreate}>Create your first board</Button>
        </EmptyContent>
      )}
    </Empty>
  )
}

export function WorkspaceNotFound() {
  return (
    <>
      <header className="flex items-center px-list-gap py-3">
        <SidebarTrigger label="Workspace and boards" />
      </header>
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <Mascot expression="puzzled" size="hero" />
          </EmptyMedia>
          <EmptyTitle level={1}>This workspace doesn't exist, or you can't see it.</EmptyTitle>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="secondary" nativeButton={false} render={<Link href="/" />}>Go to your boards</Button>
        </EmptyContent>
      </Empty>
    </>
  )
}

export function NoWorkspace({ onCreate }: Readonly<{ onCreate: () => void }>) {
  return (
    <>
      <header className="flex items-center px-list-gap py-3">
        <SidebarTrigger label="Workspace and boards" />
      </header>
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <Mascot expression="welcoming" size="hero" />
          </EmptyMedia>
          <EmptyTitle level={1}>Nowhere to put a board yet</EmptyTitle>
          <EmptyDescription>Boards live in a workspace. Make one for your team, or ask someone to add you to theirs.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button onClick={onCreate}>Create a workspace</Button>
        </EmptyContent>
      </Empty>
    </>
  )
}
