import type { Card, CardChange, CardView } from "@/types/api/card"
import type { BoardLabel, BoardSnapshot, CardCover, CardWriteSnapshot } from "@/types/board"
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query"
import { toastManager } from "@/components/ui/toast"
import { invalidateArchived } from "@/hooks/use-archived"
import { profileQueries } from "@/hooks/use-profile"
import { addCardLabel, archiveCard, createCard, getCard, moveCard, removeCardLabel, setCover, updateCard } from "@/lib/api/cards"
import { ApiError, isGone } from "@/lib/api/errors"
import { ALREADY_DELETED } from "@/lib/attachments"
import { addPendingCard, cardDestination, cardSlot, findCard, patchCard, placeCard, relocateCard, removeCard, settleCard, settleCardEdit, toggleCardLabel } from "@/lib/board/board-cache"
import { toArchivedCardFace, toCoverChange, toWireCover } from "@/lib/board/board-view"
import { patchBoard, readBoard, refetchBoard, restoreBoard, toastWriteFailure, updateBoard } from "@/lib/board/board-writes"
import { toCardBody } from "@/lib/board/card-view"
import { readCard, restoreCardAndFace, updateCard as updateCachedCard } from "@/lib/board/card-writes"
import { anchorFor, wasRenumbered } from "@/lib/board/placement"
import { cardKeys } from "@/lib/queries/keys"
import { runScoped } from "@/lib/queries/scoped-mutation"

const cardQueries = {
  detail: (cardId: string) => queryOptions({
    queryKey: cardKeys.detail(cardId),
    queryFn: async ({ signal }) => getCard(cardId, signal),
  }),
}

export function useCardBody(cardId: string, enabled: boolean) {
  return useQuery({
    ...cardQueries.detail(cardId),
    enabled,
    select: toCardBody,
  })
}

export function useArchivedCard(cardId: string, enabled: boolean, labels: readonly BoardLabel[]) {
  const timeZone = useQuery({
    ...profileQueries.me(),
    select: profile => profile.timeZone,
  }).data
  return useQuery({
    ...cardQueries.detail(cardId),
    enabled: enabled && timeZone !== undefined,
    select: view => view.isArchived && timeZone !== undefined
      ? {
          listId: view.listId,
          card: toArchivedCardFace(view, labels, {
            timeZone,
            now: new Date(),
          }),
        }
      : null,
  })
}

export function useCardAttachments(cardId: string, enabled: boolean) {
  return useQuery({
    ...cardQueries.detail(cardId),
    enabled,
    select: view => view.attachments,
  }).data
}

type CardEdit = Partial<Pick<CardChange, "title" | "description" | "dueDate" | "isDueComplete">>

type CardEditRequest = { edit: CardEdit, cardTitle: string }

type CardEditContext = BoardSnapshot & { touchedCard: boolean, previousCard: CardView | undefined }

const cardEditKey = (cardId: string) => ["edit", "card", cardId]

export function useUpdateCard(boardId: string, cardId: string) {
  const queryClient = useQueryClient()
  const detailKey = cardKeys.detail(cardId)

  function patchDetail(change: (view: CardView) => CardView) {
    queryClient.setQueryData<CardView>(detailKey, view => view && change(view))
  }

  return (variables: CardEditRequest) => {
    runScoped<Card, CardEditRequest, CardEditContext>(queryClient, `card:${cardId}`, {
      mutationKey: cardEditKey(cardId),
      mutationFn: async ({ edit }) => {
        const { description } = await queryClient.query({
          ...cardQueries.detail(cardId),
          staleTime: "static",
        })
        const card = findCard(readBoard(queryClient, boardId), cardId)
        if (!card)
          throw new Error(`Card ${cardId} isn't on board ${boardId}`)
        return updateCard(cardId, {
          title: card.title,
          description,
          dueDate: card.dueDate,
          isDueComplete: card.isDueComplete,
          startDate: card.startDate,
          dueReminderMinutes: card.dueReminderMinutes,
          labelIds: card.labelIds,
          ...edit,
        })
      },
      meta: {
        lostChange: ({ cardTitle }: CardEditRequest) => `Edit the card ${cardTitle}`,
      },
      onMutate: async ({ edit: { description, ...fields } }) => {
        const snapshot = await patchBoard(queryClient, boardId, view => patchCard(view, cardId, {
          ...fields,
          ...(description !== undefined && { hasDescription: description !== "" }),
        }))
        if (description === undefined)
          return { ...snapshot, touchedCard: false, previousCard: undefined }
        await queryClient.cancelQueries({ queryKey: detailKey })
        const previousCard = queryClient.getQueryData<CardView>(detailKey)
        patchDetail(view => ({ ...view, description }))
        return { ...snapshot, touchedCard: true, previousCard }
      },
      onSuccess: (card) => {
        if (queryClient.isMutating({
          mutationKey: cardEditKey(cardId),
        }) > 1) {
          return
        }
        updateBoard(queryClient, boardId, view => settleCardEdit(view, card))
        patchDetail(view => ({
          ...view,
          ...card,
        }))
      },
      onError: (error, { cardTitle }, context) => {
        restoreBoard(queryClient, boardId, context)
        if (context?.touchedCard === true) {
          if (context.previousCard !== undefined)
            queryClient.setQueryData(detailKey, context.previousCard)
          void queryClient.invalidateQueries({ queryKey: detailKey })
        }
        toastWriteFailure(error, `Couldn't save ${cardTitle}.`)
      },
    }, variables)
  }
}

type LabelToggle = { labelId: string, labelName: string, on: boolean, cardTitle: string }

export function useToggleCardLabel(boardId: string, cardId: string) {
  const queryClient = useQueryClient()
  return (variables: LabelToggle) => {
    runScoped<void, LabelToggle, BoardSnapshot>(queryClient, `card:${cardId}`, {
      mutationFn: async ({ labelId, on }) => on
        ? addCardLabel(cardId, labelId)
        : removeCardLabel(cardId, labelId),
      meta: {
        lostChange: ({ labelName, on, cardTitle }: LabelToggle) => on
          ? `Add the label ${labelName} to ${cardTitle}`
          : `Remove the label ${labelName} from ${cardTitle}`,
      },
      onMutate: async ({ labelId, on }) => patchBoard(queryClient, boardId, view => toggleCardLabel(view, cardId, labelId, on)),
      onError: (error, { labelName, on, cardTitle }, snapshot) => {
        restoreBoard(queryClient, boardId, snapshot)
        toastWriteFailure(error, on
          ? `Couldn't add ${labelName} to ${cardTitle}.`
          : `Couldn't remove ${labelName} from ${cardTitle}.`)
      },
    }, variables)
  }
}

type NewCardTitle = { title: string }

type CardRef = { cardId: string, title: string }

type CardMoveRequest = CardRef & {
  listId: string
  listName: string
  index: number
  /** Runs just before the cache rolls back, so the board can measure where the card is now and fly it home. */
  onRollback?: () => void
}

type CardMoveContext = BoardSnapshot & { fromListName: string | undefined }

const cardMoveKey = (cardId: string) => ["move", "card", cardId]

export function useMoveCard(boardId: string) {
  const queryClient = useQueryClient()
  return (variables: CardMoveRequest) => {
    runScoped<Card, CardMoveRequest, CardMoveContext>(queryClient, `card:${variables.cardId}`, {
      mutationKey: cardMoveKey(variables.cardId),
      mutationFn: async ({ cardId, listId, index }) => {
        const { siblings, index: at } = cardDestination(readBoard(queryClient, boardId), cardId, listId, index)
        return moveCard(cardId, {
          listId,
          ...anchorFor(siblings, at),
        })
      },
      meta: {
        lostChange: ({ title, listName }: CardMoveRequest) => `Move ${title} to ${listName}`,
      },
      onMutate: async ({ cardId, listId, index }) => {
        const snapshot = await patchBoard(queryClient, boardId, view => relocateCard(view, cardId, listId, index))
        return { ...snapshot, fromListName: cardSlot(snapshot.previous, cardId)?.list.name }
      },
      onSuccess: (card, { cardId }) => {
        if (queryClient.isMutating({
          mutationKey: cardMoveKey(cardId),
        }) > 1) {
          return
        }
        const slot = cardSlot(readBoard(queryClient, boardId), cardId)
        if (!slot)
          return
        if (slot.list.id !== card.listId || wasRenumbered(slot.siblings, slot.index, card.position))
          refetchBoard(queryClient, boardId)
        else
          updateBoard(queryClient, boardId, view => placeCard(view, cardId, card.position))
      },
      onError: (error, { title, onRollback }, context) => {
        onRollback?.()
        restoreBoard(queryClient, boardId, context)
        const where = context?.fromListName === undefined
          ? ""
          : ` It's back in ${context.fromListName}.`
        toastWriteFailure(error, `Couldn't move ${title}.${where}`, [403])
      },
    }, variables)
  }
}

export function useCreateCard(boardId: string) {
  const queryClient = useQueryClient()
  return (listId: string, variables: NewCardTitle) => {
    runScoped<Card, NewCardTitle, { pendingId: string }>(queryClient, `card-create:${listId}`, {
      mutationFn: async ({ title }) => createCard(listId, { title, isDueComplete: false }),
      meta: {
        lostChange: ({ title }: NewCardTitle) => `Add the card ${title}`,
      },
      onMutate: async ({ title }) => {
        const pendingId = `pending-${crypto.randomUUID()}`
        await patchBoard(queryClient, boardId, view => addPendingCard(view, listId, pendingId, title))
        return { pendingId }
      },
      onSuccess: (card, _variables, context) => {
        updateBoard(queryClient, boardId, view => settleCard(view, context.pendingId, card))
      },
      onError: (error, { title }, context) => {
        if (context !== undefined) {
          updateBoard(queryClient, boardId, view => removeCard(view, context.pendingId))
        }
        refetchBoard(queryClient, boardId)
        toastWriteFailure(error, `Couldn't add ${title}.`)
      },
    }, variables)
  }
}

export function useArchiveCard(boardId: string) {
  const queryClient = useQueryClient()
  return (variables: CardRef) => {
    runScoped<void, CardRef, BoardSnapshot>(queryClient, `card:${variables.cardId}`, {
      mutationFn: async ({ cardId }) => archiveCard(cardId),
      meta: {
        lostChange: ({ title }: CardRef) => `Archive the card ${title}`,
      },
      onMutate: async ({ cardId }) => patchBoard(queryClient, boardId, view => removeCard(view, cardId)),
      onSuccess: () => invalidateArchived(queryClient, boardId, "cards"),
      onError: (error, { title }, snapshot) => {
        restoreBoard(queryClient, boardId, snapshot)
        toastWriteFailure(error, `Couldn't archive ${title}.`)
      },
    }, variables)
  }
}

type CoverRequest = { cover: CardCover | undefined, cardTitle: string }

function toastCoverFailure(error: Error) {
  if (isGone(error)) {
    toastManager.add({ title: ALREADY_DELETED, type: "error" })
    return
  }
  if (error instanceof ApiError && (error.hasCode("notImage") || error.hasCode("notOnCard"))) {
    toastManager.add({ title: error.message, type: "error" })
    return
  }
  toastWriteFailure(error, "Couldn't change the cover.")
}

export function useSetCover(boardId: string, cardId: string) {
  const queryClient = useQueryClient()
  return (variables: CoverRequest) => {
    runScoped<void, CoverRequest, CardWriteSnapshot>(queryClient, `card:${cardId}`, {
      mutationFn: async ({ cover }) => setCover(cardId, toCoverChange(cover)),
      meta: {
        lostChange: ({ cardTitle }: CoverRequest) => `Change the cover of ${cardTitle}`,
      },
      onMutate: async ({ cover }) => {
        const wire = toWireCover(cover)
        await queryClient.cancelQueries({
          queryKey: cardKeys.detail(cardId),
        })
        const previousCard = readCard(queryClient, cardId)
        updateCachedCard(queryClient, cardId, view => ({ ...view, cover: wire }))
        const snapshot = await patchBoard(queryClient, boardId, view => patchCard(view, cardId, { cover: wire }))
        return { ...snapshot, previousCard }
      },
      onError: (error, _variables, snapshot) => {
        restoreCardAndFace(queryClient, boardId, cardId, snapshot)
        toastCoverFailure(error)
      },
    }, variables)
  }
}
