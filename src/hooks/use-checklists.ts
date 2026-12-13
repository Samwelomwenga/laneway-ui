import type { CardChange } from "@/lib/board/card-writes"
import type { CheckItem } from "@/types/api/check-item"
import type { Checklist } from "@/types/api/checklist"
import type { CachedCardView, CardWriteSnapshot } from "@/types/board"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { createCheckItem, createChecklist, deleteCheckItem, deleteChecklist, moveCheckItem, moveChecklist, renameCheckItem, renameChecklist, setCheckItemChecked, setChecklistArchived } from "@/lib/api/checklists"
import { toastWriteFailure } from "@/lib/board/board-writes"
import {
  addPendingCheckItem,
  addPendingChecklist,
  checkItemDestination,
  checkItemSlot,
  checklistDestination,
  checklistHolding,
  checklistSlot,
  findChecklist,
  patchCheckItem,
  placeCheckItem,
  placeChecklist,
  relocateCheckItem,
  relocateChecklist,
  removeCheckItem,
  removeChecklist,
  renameChecklist as renameCachedChecklist,
  setChecklistArchived as setCachedChecklistArchived,
  settleCheckItem,
  settleChecklist,
} from "@/lib/board/card-cache"
import { patchChecklistsAndCounts, readCard, refetchCard, restoreCardAndFace, updateCard } from "@/lib/board/card-writes"
import { anchorFor, wasRenumbered } from "@/lib/board/placement"

type ChecklistWrite<TData, TVariables> = {
  mutationKey?: readonly unknown[]
  mutationFn: (variables: TVariables) => Promise<TData>
  lostChange: (variables: TVariables) => string
  patch: (variables: TVariables) => CardChange
  failure: (variables: TVariables, snapshot: CardWriteSnapshot | undefined) => string
  apiStatuses?: readonly number[]
  onSuccess?: (data: TData, variables: TVariables) => void
}

function useChecklistWrite<TData, TVariables>(boardId: string, cardId: string, write: ChecklistWrite<TData, TVariables>) {
  const queryClient = useQueryClient()
  return useMutation<TData, Error, TVariables, CardWriteSnapshot>({
    mutationKey: write.mutationKey,
    mutationFn: write.mutationFn,
    meta: { lostChange: write.lostChange },
    onMutate: async variables => patchChecklistsAndCounts(queryClient, boardId, cardId, write.patch(variables)),
    onSuccess: write.onSuccess,
    onError: (error, variables, snapshot) => {
      restoreCardAndFace(queryClient, boardId, cardId, snapshot)
      toastWriteFailure(error, write.failure(variables, snapshot), write.apiStatuses)
    },
  })
}

function useCardCache(cardId: string) {
  const queryClient = useQueryClient()
  return {
    queryClient,
    read: () => readCard(queryClient, cardId),
    update: (change: CardChange) => updateCard(queryClient, cardId, change),
    refetch: () => refetchCard(queryClient, cardId),
    laterMovePending: <TVariables>(mutationKey: readonly unknown[], isSameItem: (variables: TVariables) => boolean) =>
      queryClient.isMutating({
        mutationKey,
        predicate: mutation => isSameItem(mutation.state.variables as TVariables),
      }),
  }
}

function checklistName(view: CachedCardView | undefined, checklistId: string) {
  return findChecklist(view, checklistId)?.name ?? ""
}

function checkItemName(view: CachedCardView | undefined, itemId: string) {
  return checklistHolding(view, itemId)?.checkItems.find(item => item.id === itemId)?.name ?? ""
}

function pendingId() {
  return `pending-${crypto.randomUUID()}`
}

type NewChecklist = { pendingId: string, name: string }

export function useCreateChecklist(boardId: string, cardId: string) {
  const cache = useCardCache(cardId)
  const { mutate } = useChecklistWrite<Checklist, NewChecklist>(boardId, cardId, {
    mutationFn: async ({ name }) => createChecklist(cardId, { name }),
    lostChange: ({ name }) => `Add the checklist ${name}`,
    patch: ({ pendingId, name }) => view => addPendingChecklist(view, pendingId, name),
    failure: ({ name }) => `Couldn't add the checklist ${name}.`,
    onSuccess: (checklist, { pendingId }) => cache.update(view => settleChecklist(view, pendingId, checklist)),
  })
  return (name: string) => mutate({
    pendingId: pendingId(),
    name,
  })
}

type ChecklistRename = { checklistId: string, from: string, name: string }

export function useRenameChecklist(boardId: string, cardId: string) {
  const cache = useCardCache(cardId)
  const { mutate } = useChecklistWrite<Checklist, ChecklistRename>(boardId, cardId, {
    mutationFn: async ({ checklistId, name }) => renameChecklist(checklistId, { name }),
    lostChange: ({ from, name }) => `Rename the checklist ${from} to ${name}`,
    patch: ({ checklistId, name }) => view => renameCachedChecklist(view, checklistId, name),
    failure: ({ from }) => `Couldn't rename the checklist ${from}.`,
  })
  return (checklistId: string, name: string) => mutate({
    checklistId,
    from: checklistName(cache.read(), checklistId),
    name,
  })
}

type ChecklistMove = { checklistId: string, name: string, index: number }

const CHECKLIST_MOVE_KEY = ["move", "checklist"]

export function useMoveChecklist(boardId: string, cardId: string) {
  const cache = useCardCache(cardId)
  const { mutate } = useChecklistWrite<Checklist, ChecklistMove>(boardId, cardId, {
    mutationKey: CHECKLIST_MOVE_KEY,
    mutationFn: async ({ checklistId, index }) => {
      const { siblings, index: at } = checklistDestination(cache.read(), checklistId, index)
      return moveChecklist(checklistId, anchorFor(siblings, at))
    },
    lostChange: ({ name }) => `Move the checklist ${name}`,
    patch: ({ checklistId, index }) => view => relocateChecklist(view, checklistId, index),
    failure: ({ name }) => `Couldn't move the checklist ${name}. It's back where it was.`,
    apiStatuses: [403],
    onSuccess: (checklist) => {
      if (cache.laterMovePending(CHECKLIST_MOVE_KEY, ({ checklistId }: ChecklistMove) => checklistId === checklist.id) > 1)
        return
      const slot = checklistSlot(cache.read(), checklist.id)
      if (!slot)
        return
      if (wasRenumbered(slot.siblings, slot.index, checklist.position))
        cache.refetch()
      else
        cache.update(view => placeChecklist(view, checklist.id, checklist.position))
    },
  })
  return (checklistId: string, index: number) => mutate({
    checklistId,
    name: checklistName(cache.read(), checklistId),
    index,
  })
}

type ChecklistRef = { checklistId: string, name: string }

type ChecklistArchive = ChecklistRef & { archived: boolean }

export function useSetChecklistArchived(boardId: string, cardId: string) {
  const cache = useCardCache(cardId)
  const { mutate } = useChecklistWrite<void, ChecklistArchive>(boardId, cardId, {
    mutationFn: async ({ checklistId, archived }) => setChecklistArchived(checklistId, archived),
    lostChange: ({ name, archived }) => archived
      ? `Archive the checklist ${name}`
      : `Restore the checklist ${name}`,
    patch: ({ checklistId, archived }) => view => setCachedChecklistArchived(view, checklistId, archived),
    failure: ({ name, archived }) => archived
      ? `Couldn't archive the checklist ${name}.`
      : `Couldn't restore the checklist ${name}.`,
  })
  return (checklistId: string, archived: boolean) => mutate({
    checklistId,
    name: checklistName(cache.read(), checklistId),
    archived,
  })
}

export function useDeleteChecklist(boardId: string, cardId: string) {
  const cache = useCardCache(cardId)
  const { mutate } = useChecklistWrite<void, ChecklistRef>(boardId, cardId, {
    mutationFn: async ({ checklistId }) => deleteChecklist(checklistId),
    lostChange: ({ name }) => `Delete the checklist ${name}`,
    patch: ({ checklistId }) => view => removeChecklist(view, checklistId),
    failure: ({ name }) => `Couldn't delete the checklist ${name}.`,
  })
  return (checklistId: string) => mutate({
    checklistId,
    name: checklistName(cache.read(), checklistId),
  })
}

type NewCheckItem = { checklistId: string, pendingId: string, name: string }

export function useCreateCheckItem(boardId: string, cardId: string) {
  const cache = useCardCache(cardId)
  const { mutate } = useChecklistWrite<CheckItem, NewCheckItem>(boardId, cardId, {
    mutationFn: async ({ checklistId, name }) => createCheckItem(checklistId, { name }),
    lostChange: ({ name }) => `Add the check item ${name}`,
    patch: ({ checklistId, pendingId, name }) => view => addPendingCheckItem(view, checklistId, pendingId, name),
    failure: ({ name }) => `Couldn't add ${name}.`,
    onSuccess: (item, { pendingId }) => cache.update(view => settleCheckItem(view, pendingId, item)),
  })
  return (checklistId: string, name: string) => mutate({
    checklistId,
    pendingId: pendingId(),
    name,
  })
}

type CheckItemToggle = { itemId: string, name: string, checked: boolean }

export function useToggleCheckItem(boardId: string, cardId: string) {
  const cache = useCardCache(cardId)
  const { mutate } = useChecklistWrite<void, CheckItemToggle>(boardId, cardId, {
    mutationFn: async ({ itemId, checked }) => setCheckItemChecked(itemId, checked),
    lostChange: ({ name, checked }) => checked
      ? `Check ${name}`
      : `Uncheck ${name}`,
    patch: ({ itemId, checked }) => view => patchCheckItem(view, itemId, { isChecked: checked }),
    failure: ({ name, checked }) => checked
      ? `Couldn't check ${name}.`
      : `Couldn't uncheck ${name}.`,
  })
  return (itemId: string, checked: boolean) => mutate({
    itemId,
    name: checkItemName(cache.read(), itemId),
    checked,
  })
}

type CheckItemRename = { itemId: string, from: string, name: string }

export function useRenameCheckItem(boardId: string, cardId: string) {
  const cache = useCardCache(cardId)
  const { mutate } = useChecklistWrite<CheckItem, CheckItemRename>(boardId, cardId, {
    mutationFn: async ({ itemId, name }) => renameCheckItem(itemId, { name }),
    lostChange: ({ from, name }) => `Rename the check item ${from} to ${name}`,
    patch: ({ itemId, name }) => view => patchCheckItem(view, itemId, { name }),
    failure: ({ from }) => `Couldn't rename ${from}.`,
  })
  return (itemId: string, name: string) => mutate({
    itemId,
    from: checkItemName(cache.read(), itemId),
    name,
  })
}

type CheckItemMoveRequest = { itemId: string, name: string, from: string, checklistId: string, index: number }

const CHECK_ITEM_MOVE_KEY = ["move", "check-item"]

export function useMoveCheckItem(boardId: string, cardId: string) {
  const cache = useCardCache(cardId)
  const { mutate } = useChecklistWrite<CheckItem, CheckItemMoveRequest>(boardId, cardId, {
    mutationKey: CHECK_ITEM_MOVE_KEY,
    mutationFn: async ({ itemId, checklistId, index }) => {
      const { siblings, index: at } = checkItemDestination(cache.read(), itemId, checklistId, index)
      return moveCheckItem(itemId, {
        checklistId,
        ...anchorFor(siblings, at),
      })
    },
    lostChange: ({ name }) => `Move the check item ${name}`,
    patch: ({ itemId, checklistId, index }) => view => relocateCheckItem(view, itemId, checklistId, index),
    failure: ({ name, from }) => `Couldn't move ${name}. It's back in ${from}.`,
    apiStatuses: [403],
    onSuccess: (item) => {
      if (cache.laterMovePending(CHECK_ITEM_MOVE_KEY, ({ itemId }: CheckItemMoveRequest) => itemId === item.id) > 1)
        return
      const slot = checkItemSlot(cache.read(), item.id)
      if (!slot)
        return
      if (slot.checklist.id !== item.checklistId || wasRenumbered(slot.siblings, slot.index, item.position))
        cache.refetch()
      else
        cache.update(view => placeCheckItem(view, item.id, item.position))
    },
  })
  return (itemId: string, checklistId: string, index: number) => {
    const view = cache.read()
    mutate({
      itemId,
      name: checkItemName(view, itemId),
      from: checklistHolding(view, itemId)?.name ?? "",
      checklistId,
      index,
    })
  }
}

type CheckItemRef = { itemId: string, name: string }

export function useDeleteCheckItem(boardId: string, cardId: string) {
  const cache = useCardCache(cardId)
  const { mutate } = useChecklistWrite<void, CheckItemRef>(boardId, cardId, {
    mutationFn: async ({ itemId }) => deleteCheckItem(itemId),
    lostChange: ({ name }) => `Delete the check item ${name}`,
    patch: ({ itemId }) => view => removeCheckItem(view, itemId),
    failure: ({ name }) => `Couldn't delete ${name}.`,
  })
  return (itemId: string) => mutate({
    itemId,
    name: checkItemName(cache.read(), itemId),
  })
}
