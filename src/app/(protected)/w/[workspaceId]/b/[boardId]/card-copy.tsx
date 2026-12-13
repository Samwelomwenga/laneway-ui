"use client"

import type { BoardListData } from "@/types/board"
import { useState } from "react"
import { CopyDialog } from "@/components/copies/copy-dialog"
import { useCopyCard } from "@/hooks/use-copies"
import { isGone } from "@/lib/api/errors"
import { locateCard, moveListsOf } from "@/lib/board/card-lookup"

type CardCopyDialogProps = Readonly<{
  boardId: string
  cardId: string
  lists: BoardListData[]
  onClosed: () => void
}>

export function CardCopyDialog({ boardId, cardId, lists, onClosed }: CardCopyDialogProps) {
  const [open, setOpen] = useState(true)
  const copy = useCopyCard(boardId, cardId)
  const [sourceAtOpen] = useState(() => locateCard(lists, cardId))
  if (!sourceAtOpen)
    return null

  return (
    <CopyDialog
      open={open}
      target={{
        kind: "card",
        title: sourceAtOpen.card.title,
        from: sourceAtOpen.placement,
        lists: moveListsOf(lists),
      }}
      pending={copy.isPending}
      error={isGone(copy.error)
        ? null
        : copy.error}
      onSubmit={values => copy.mutate(values, {
        onSuccess: () => setOpen(false),
        onError: (error) => {
          if (isGone(error))
            setOpen(false)
        },
      })}
      onOpenChange={setOpen}
      onClosed={onClosed}
    />
  )
}
