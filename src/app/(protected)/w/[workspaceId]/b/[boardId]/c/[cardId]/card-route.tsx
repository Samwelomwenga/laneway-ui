"use client"

import type { AppAbility } from "@/lib/abilities"
import type { Placement } from "@/lib/board/placement"
import type { CalendarDay } from "@/lib/card-fields"
import type { Attachment } from "@/types/api/attachment"
import type { AttachmentTile } from "@/types/attachments"
import type { BoardCardData, BoardData, BoardLabel, CardCover, CardEdits, ChecklistEdits, DescriptionState, LabelEdits } from "@/types/board"
import type { CommentEdits, ComposerSlot, ConversationView, RestoreText } from "@/types/conversation"
import { subject } from "@casl/ability"
import { useParams, useRouter } from "next/navigation"
import { useState } from "react"
import { CardCopyDialog } from "@/app/(protected)/w/[workspaceId]/b/[boardId]/card-copy"
import { useCardHistory } from "@/app/(protected)/w/[workspaceId]/b/[boardId]/card-history"
import { cardOpenButton } from "@/components/board/move-motion"
import { CardDetail } from "@/components/card-detail/card-detail"
import { ConversationColumn } from "@/components/conversation/conversation-column"
import { useToastManager } from "@/components/ui/toast"
import { useBoardAbility } from "@/hooks/use-abilities"
import { toConversationState, useCardConversation } from "@/hooks/use-activity"
import { useDeleteArchivedCard, useRestoreArchivedCard } from "@/hooks/use-archived"
import { useAddLink, useDeleteAttachment, useOpenAttachment, useRenameAttachment, useUploadAttachment, useUploads } from "@/hooks/use-attachments"
import { useBoard } from "@/hooks/use-boards"
import { useArchivedCard, useCardAttachments, useCardBody, useMoveCard, useSetCover, useToggleCardLabel, useUpdateCard } from "@/hooks/use-cards"
import { useCreateCheckItem, useCreateChecklist, useDeleteCheckItem, useDeleteChecklist, useMoveCheckItem, useMoveChecklist, useRenameCheckItem, useRenameChecklist, useSetChecklistArchived, useToggleCheckItem } from "@/hooks/use-checklists"
import { useCreateComment, useDeleteComment, useEditComment } from "@/hooks/use-comments"
import { duplicateLabelRefusal, useCreateLabel, useDeleteLabel, useRenameLabel } from "@/hooks/use-labels"
import { useListNameOnBoard } from "@/hooks/use-lists"
import { useTimeZone } from "@/hooks/use-profile"
import { isMissingOrHidden, SessionEndedError } from "@/lib/api/errors"
import { toWireColor, toWireDueDate } from "@/lib/board/board-view"
import { visibleWriteFailure } from "@/lib/board/board-writes"
import { locateCard, moveListsOf } from "@/lib/board/card-lookup"
import { labelName } from "@/lib/label-colors"
import { boardHref } from "@/lib/routes"

export function CardRoute() {
  const { workspaceId, boardId, cardId } = useParams<{ workspaceId: string, boardId: string, cardId: string }>()
  return <CardContainer key={cardId} workspaceId={workspaceId} boardId={boardId} cardId={cardId} />
}

function descriptionState(body: ReturnType<typeof useCardBody>): DescriptionState {
  if (body.data !== undefined)
    return { status: "loaded", text: body.data.description }
  if (body.error !== null && !(body.error instanceof SessionEndedError)) {
    return {
      status: "failed",
      retry: () => void body.refetch(),
    }
  }
  return { status: "loading" }
}

function composerSlot(ability: AppAbility | undefined, onPost: (text: string, restore: RestoreText) => void): ComposerSlot {
  if (!ability)
    return { kind: "none" }
  if (ability.can("create", "Comment"))
    return { kind: "composer", onPost }
  const reason = ability.relevantRuleFor("create", "Comment")?.reason
  return reason === undefined
    ? { kind: "none" }
    : { kind: "refused", reason }
}

function CardContainer({ workspaceId, boardId, cardId }: Readonly<{ workspaceId: string, boardId: string, cardId: string }>) {
  const router = useRouter()
  const cardHistory = useCardHistory()
  const [openedFromBoard] = useState(() => cardHistory.openedFromBoard(cardId))
  const [open, setOpen] = useState(true)
  const [copying, setCopying] = useState(false)
  const { board } = useBoard(boardId)
  const { ability } = useBoardAbility(boardId)
  const located = board && locateCard(board.lists, cardId)
  const body = useCardBody(cardId, located !== undefined)
  const archivedCard = useArchivedCard(cardId, board !== undefined && located === undefined, board?.labels ?? [])
  const listOnBoard = board?.lists.find(list => list.id === archivedCard.data?.listId)?.name
  const archivedList = useListNameOnBoard(boardId, archivedCard.data && listOnBoard === undefined
    ? archivedCard.data.listId
    : undefined)
  const archivedListName = listOnBoard ?? archivedList.data ?? undefined
  const archived = located === undefined && archivedCard.data && archivedListName !== undefined
    ? { card: archivedCard.data.card, listName: archivedListName }
    : undefined
  const restore = useRestoreArchivedCard(boardId, cardId)
  const remove = useDeleteArchivedCard(boardId, cardId)
  const writesFor = useCardWrites(boardId, cardId)
  const openAttachment = useOpenAttachment(cardId)
  const wireAttachments = useCardAttachments(cardId, located !== undefined)
  const uploads = useUploads(cardId)
  const upload = useUploadAttachment(boardId, cardId)
  const attachmentWritesFor = useAttachmentWrites(boardId, cardId)
  const [view, setView] = useState<ConversationView>("comments")
  const conversation = useCardConversation(boardId, cardId, view)
  const postComment = useCreateComment(boardId, cardId)
  const editComment = useEditComment(cardId)
  const deleteComment = useDeleteComment(boardId, cardId)
  const timeZone = useTimeZone()

  if (!board || (located === undefined && (archivedCard.isPending || archivedList.isLoading)))
    return null

  const missing = located === undefined || isMissingOrHidden(body.error)
  const card = missing
    ? archived?.card
    : located.card
  const commentEdits: CommentEdits = {
    onEdit: (commentId, text, restore) => editComment({ commentId, text, restore }),
    onDelete: deleteComment,
  }

  return (
    <CardDetail
      open={open}
      card={card}
      {...(archived && ability && {
        archived: archivedBar(archived, ability, restore, remove, () => setOpen(false)),
      })}
      description={descriptionState(body)}
      checklists={body.data?.checklists ?? []}
      attachments={body.data?.attachments ?? []}
      uploads={{ tiles: uploads, onRetry: upload.retry, onDismiss: upload.dismiss }}
      onOpenFile={tile => void openAttachment(tile)}
      placement={located?.placement}
      lists={moveListsOf(board.lists)}
      boardLabels={board.labels}
      conversation={(
        <ConversationColumn
          state={toConversationState(conversation)}
          view={view}
          onViewChange={setView}
          composer={missing
            ? { kind: "none" }
            : composerSlot(ability, postComment)}
          {...(!missing && { commentEdits })}
          timeZone={timeZone}
          now={new Date(conversation.dataUpdatedAt)}
        />
      )}
      {...(located && !missing && ability && {
        ...writesFor(board, located.card, ability),
        ...attachmentWritesFor(ability, located.card, wireAttachments ?? [], upload),
        ...(ability.can("create", "Card") && {
          onCopy: () => setCopying(true),
        }),
      })}
      onOpenChange={setOpen}
      onClosed={() => {
        if (openedFromBoard)
          router.back()
        else
          router.replace(boardHref(workspaceId, boardId))
      }}
      finalFocus={() => cardOpenButton(cardId)}
    >
      {copying && <CardCopyDialog boardId={boardId} cardId={cardId} lists={board.lists} onClosed={() => setCopying(false)} />}
    </CardDetail>
  )
}

type ArchivedWrite = ReturnType<typeof useRestoreArchivedCard>

function archivedBar(archived: { card: BoardCardData, listName: string }, ability: AppAbility, restore: ArchivedWrite, remove: ArchivedWrite, onDeleted: () => void) {
  const { title } = archived.card
  return {
    listName: archived.listName,
    ...(ability.can("archive", "Card") && {
      onRestore: () => restore.mutate(title),
    }),
    restoring: restore.isPending,
    ...(ability.can("delete", "Card") && {
      onDelete: () => remove.mutate(title, { onSuccess: onDeleted }),
    }),
    deleting: remove.isPending,
    error: barError(restore.error, `Couldn't restore ${title}.`)
      ?? barError(remove.error, `Couldn't delete ${title}.`),
  }
}

function barError(error: Error | null, fallback: string): string | undefined {
  return error === null
    ? undefined
    : visibleWriteFailure(error, fallback, [400, 403, 409])
}

async function labelWrite(write: Promise<unknown>) {
  try {
    await write
    return { status: "saved" } as const
  }
  catch (error) {
    const refusal = duplicateLabelRefusal(error)
    return refusal === undefined
      ? { status: "failed" } as const
      : { status: "refused", ...refusal } as const
  }
}

function useCardWrites(boardId: string, cardId: string) {
  const timeZone = useTimeZone()
  const updateCard = useUpdateCard(boardId, cardId)
  const toggleLabel = useToggleCardLabel(boardId, cardId)
  const moveCard = useMoveCard(boardId)
  const createLabel = useCreateLabel(boardId)
  const renameLabel = useRenameLabel(boardId)
  const deleteLabel = useDeleteLabel(boardId)
  const checklistEdits = useChecklistEdits(boardId, cardId)
  const toastManager = useToastManager()

  return (board: BoardData, card: BoardCardData, ability: AppAbility): CardEdits => {
    const cardTitle = card.title
    const listName = (listId: string) => board.lists.find(list => list.id === listId)?.name ?? ""
    const describe = ({ listId, index, total }: Placement) => `${listName(listId)}, position ${index + 1} of ${total}`
    const boardLabelName = (labelId: string) => {
      const label = board.labels.find(item => item.id === labelId)
      return label
        ? labelName(label)
        : ""
    }

    function move(listId: string, index: number) {
      moveCard({
        cardId,
        title: cardTitle,
        listId,
        listName: listName(listId),
        index,
      })
    }

    const labelEdits: LabelEdits = {
      onCreate: async ({ name, color }) => labelWrite(createLabel.mutateAsync({
        name,
        color: color === undefined
          ? null
          : toWireColor(color),
      })),
      onRename: async (labelId, name) => labelWrite(renameLabel.mutateAsync({
        labelId,
        from: boardLabelName(labelId),
        name,
      })),
      onDelete: (labelId) => {
        deleteLabel.mutate({
          labelId,
          name: boardLabelName(labelId),
        })
      },
    }

    const editsCard = ability.can("update", "Card")
    const editsLabels = (["create", "update", "delete"] as const).every(action => ability.can(action, "Label"))
    const editsChecklists = (["create", "update", "delete", "move"] as const).every(action => ability.can(action, "Checklist"))

    return {
      ...(editsCard && {
        onRename: (title: string) => updateCard({
          edit: { title },
          cardTitle,
        }),
        onDescriptionChange: (description: string) => updateCard({
          edit: { description },
          cardTitle,
        }),
        onDueChange: (date: CalendarDay | undefined) => updateCard({
          edit: {
            dueDate: date === undefined
              ? null
              : toWireDueDate(date, timeZone),
          },
          cardTitle,
        }),
        onDueCompleteChange: (isDueComplete: boolean) => updateCard({
          edit: { isDueComplete },
          cardTitle,
        }),
        onToggleLabel: (label: BoardLabel, on: boolean) => toggleLabel({
          labelId: label.id,
          labelName: labelName(label),
          on,
          cardTitle,
        }),
        ...(editsLabels && { labelEdits }),
      }),
      ...(editsChecklists && { checklistEdits }),
      ...(ability.can("move", "Card") && {
        onMove: ((_card, from, to) => {
          const total = to.listId === from.listId
            ? from.total
            : (board.lists.find(list => list.id === to.listId)?.cards.length ?? 0) + 1
          move(to.listId, to.index)
          const toastId = toastManager.add({
            title: `Moved ${cardTitle} to ${describe({ ...to, total })}.`,
            actionProps: {
              children: "Undo",
              onClick() {
                toastManager.close(toastId)
                move(from.listId, from.index)
                document.querySelector<HTMLElement>("[data-slot=dialog-content]")?.focus()
              },
            },
          })
        }) satisfies CardEdits["onMove"],
      }),
    }
  }
}

type UploadActions = Pick<ReturnType<typeof useUploadAttachment>, "upload" | "uploadCover">

function useAttachmentWrites(boardId: string, cardId: string) {
  const addLink = useAddLink(boardId, cardId)
  const rename = useRenameAttachment(boardId, cardId)
  const remove = useDeleteAttachment(boardId, cardId)
  const setCover = useSetCover(boardId, cardId)

  return (ability: AppAbility, card: BoardCardData, attachments: readonly Attachment[], { upload, uploadCover }: UploadActions): Pick<CardEdits, "attachmentEdits" | "tileEdits" | "coverEdits"> => {
    const editsCover = ability.can("update", "Card")
    const changeCover = (cover: CardCover | undefined) => setCover({ cover, cardTitle: card.title })
    const isCover = (attachmentId: string) => card.cover?.kind === "image" && card.cover.attachmentId === attachmentId

    return {
      ...(ability.can("create", "Attachment") && {
        attachmentEdits: { onUpload: upload, onAddLink: addLink },
      }),
      ...(editsCover && {
        coverEdits: {
          onChange: changeCover,
          ...(ability.can("create", "Attachment") && {
            onUpload: (file: File) => uploadCover(file, attachment => changeCover({ kind: "image", attachmentId: attachment.id })),
          }),
        },
      }),
      tileEdits: (tile: AttachmentTile) => {
        const attachment = attachments.find(item => item.id === tile.id)
        if (!attachment)
          return {}
        const ref = { attachmentId: tile.id, name: tile.name }
        const coverItem = isCover(tile.id)
          ? {
              onRemoveCover: () => changeCover(undefined),
            }
          : {
              onMakeCover: () => changeCover({ kind: "image", attachmentId: tile.id }),
            }
        return {
          ...(editsCover && tile.kind === "file" && tile.image && coverItem),
          ...(ability.can("update", subject("Attachment", attachment)) && {
            onRename: (name: string, restore: RestoreText) => rename(ref, name, restore),
          }),
          ...(ability.can("delete", subject("Attachment", attachment)) && {
            onDelete: () => remove(ref),
          }),
        }
      },
    }
  }
}

function useChecklistEdits(boardId: string, cardId: string): ChecklistEdits {
  const setArchived = useSetChecklistArchived(boardId, cardId)
  return {
    onCreate: useCreateChecklist(boardId, cardId),
    onRename: useRenameChecklist(boardId, cardId),
    onMove: useMoveChecklist(boardId, cardId),
    onArchive: checklistId => setArchived(checklistId, true),
    onRestore: checklistId => setArchived(checklistId, false),
    onDelete: useDeleteChecklist(boardId, cardId),
    onCreateItem: useCreateCheckItem(boardId, cardId),
    onToggleItem: useToggleCheckItem(boardId, cardId),
    onRenameItem: useRenameCheckItem(boardId, cardId),
    onMoveItem: useMoveCheckItem(boardId, cardId),
    onDeleteItem: useDeleteCheckItem(boardId, cardId),
  }
}
