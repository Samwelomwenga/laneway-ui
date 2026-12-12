"use client"

import type { ArchivedItem, ArchivedKind } from "@/types/archived"
import { Search01Icon } from "@hugeicons/core-free-icons"
import { useState } from "react"
import { DeleteConfirmation } from "@/components/delete-confirmation"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useDebouncedCallback } from "@/hooks/use-debounced-callback"

const SEARCH_DELAY_MS = 300

export const ARCHIVED_KINDS = ["cards", "lists"] as const satisfies readonly ArchivedKind[]

const KIND_LABEL: Record<ArchivedKind, string> = {
  cards: "Cards",
  lists: "Lists",
}

type ArchivedItemsViewProps = Readonly<{
  kind: ArchivedKind
  onKindChange: (kind: ArchivedKind) => void
  searchTerm: string
  onSearch: (searchTerm: string) => void
  /** `undefined` while the first page loads. */
  items: readonly ArchivedItem[] | undefined
  /** Shows in place of the rows when they failed to load. */
  failure?: React.ReactNode
  listName?: (listId: string) => string | undefined
  onRestore?: (item: ArchivedItem) => void
  onDelete?: (item: ArchivedItem) => void
  onLoadMore?: () => void
  loadingMore?: boolean
}>

export function ArchivedItemsView({ kind, onKindChange, searchTerm, onSearch, items, failure, listName, onRestore, onDelete, onLoadMore, loadingMore = false }: ArchivedItemsViewProps) {
  const search = useDebouncedCallback(onSearch, SEARCH_DELAY_MS)
  return (
    <Tabs
      value={kind}
      onValueChange={(value) => {
        const next = ARCHIVED_KINDS.find(option => option === value)
        if (next !== undefined)
          onKindChange(next)
      }}
      className="min-h-0 flex-1 gap-section-gap overflow-y-auto px-6 pt-2 pb-6"
    >
      <div className="flex flex-col gap-3">
        <TabsList aria-label="Archived">
          {ARCHIVED_KINDS.map(value => <TabsTrigger key={value} value={value}>{KIND_LABEL[value]}</TabsTrigger>)}
        </TabsList>
        <div className="relative">
          <Label htmlFor="archived-search" className="sr-only">Search archived items</Label>
          <Icon icon={Search01Icon} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="archived-search"
            type="search"
            placeholder="Search"
            className="ps-9"
            defaultValue={searchTerm}
            onChange={event => search(event.target.value.trim())}
          />
        </div>
      </div>
      <TabsContent value={kind} className="flex flex-col gap-3">
        {failure ?? (
          <>
            {items === undefined && <RowSkeletons />}
            {items?.length === 0 && (
              <p className="py-6 text-center text-body text-muted-foreground">
                {searchTerm === ""
                  ? `No archived ${kind}.`
                  : `Nothing archived matches ${searchTerm}.`}
              </p>
            )}
            {items !== undefined && items.length > 0 && (
              <ul aria-label={`Archived ${kind}`} className="flex flex-col gap-2">
                {items.map(item => (
                  <ArchivedRow
                    key={item.id}
                    item={item}
                    from={item.listId === undefined
                      ? undefined
                      : listName?.(item.listId)}
                    onRestore={onRestore}
                    onDelete={onDelete}
                  />
                ))}
              </ul>
            )}
            {onLoadMore && (
              <Button variant="link" size="inline" className="self-start" disabled={loadingMore} onClick={onLoadMore}>
                {loadingMore
                  ? "Loading…"
                  : "Load more"}
              </Button>
            )}
          </>
        )}
      </TabsContent>
    </Tabs>
  )
}

type ArchivedRowProps = Readonly<{
  item: ArchivedItem
  from: string | undefined
  onRestore: ((item: ArchivedItem) => void) | undefined
  onDelete: ((item: ArchivedItem) => void) | undefined
}>

function ArchivedRow({ item, from, onRestore, onDelete }: ArchivedRowProps) {
  const [confirming, setConfirming] = useState(false)
  return (
    <li className="flex flex-col gap-2 rounded-card bg-card p-3 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-card-title">{item.name}</p>
          {from !== undefined && <p className="truncate text-meta text-muted-foreground">{`From ${from}`}</p>}
        </div>
        {onRestore && <Button variant="secondary" onClick={() => onRestore(item)}>Restore</Button>}
        {onDelete && !confirming && (
          <Button variant="ghost" className="text-destructive" onClick={() => setConfirming(true)}>Delete</Button>
        )}
      </div>
      {onDelete && confirming && (
        <DeleteConfirmation
          question={`Delete ${item.name}? This can't be undone.`}
          onDelete={() => onDelete(item)}
          onCancel={() => setConfirming(false)}
        />
      )}
    </li>
  )
}

function RowSkeletons() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-16" />
      <Skeleton className="h-16" />
    </div>
  )
}
