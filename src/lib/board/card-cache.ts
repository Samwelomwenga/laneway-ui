import type { Attachment } from "@/types/api/attachment"
import type { CheckItem } from "@/types/api/check-item"
import type { Checklist } from "@/types/api/checklist"
import type { CachedAttachment, CachedCardView, CachedCheckItem, CachedChecklist } from "@/types/board"
import { estimatePosition, inOrder, POSITION_GAP } from "@/lib/board/placement"

type Slot<T> = { siblings: T[], index: number }

function bottomPosition(items: readonly { position: number }[]): number {
  return items.reduce((highest, item) => Math.max(highest, item.position), 0) + POSITION_GAP
}

function auditFields(id: string) {
  return {
    id,
    createdAt: new Date().toISOString(),
    updatedAt: null,
    createdBy: "",
    updatedBy: null,
  }
}

function mapChecklists(view: CachedCardView, change: (checklist: CachedChecklist) => CachedChecklist): CachedCardView {
  return {
    ...view,
    checklists: view.checklists.map(change),
  }
}

function mapChecklist(view: CachedCardView, checklistId: string, change: (checklist: CachedChecklist) => CachedChecklist): CachedCardView {
  return mapChecklists(view, checklist => checklist.id === checklistId
    ? change(checklist)
    : checklist)
}

function mapCheckItem(view: CachedCardView, itemId: string, change: (item: CachedCheckItem) => CachedCheckItem): CachedCardView {
  return mapChecklists(view, checklist => checklist.checkItems.some(item => item.id === itemId)
    ? {
        ...checklist,
        checkItems: checklist.checkItems.map(item => item.id === itemId
          ? change(item)
          : item),
      }
    : checklist)
}

function openChecklists(view: CachedCardView | undefined): CachedChecklist[] {
  return inOrder(view?.checklists.filter(checklist => !checklist.isArchived) ?? [])
}

/** laneway-api counts check items on open checklists only. */
export function tallyCheckItems(view: CachedCardView): { checkItemCount: number, checkedItemCount: number } {
  const items = openChecklists(view).flatMap(checklist => checklist.checkItems)
  return {
    checkItemCount: items.length,
    checkedItemCount: items.filter(item => item.isChecked).length,
  }
}

export function findChecklist(view: CachedCardView | undefined, checklistId: string): CachedChecklist | undefined {
  return view?.checklists.find(checklist => checklist.id === checklistId)
}

export function checklistHolding(view: CachedCardView | undefined, itemId: string): CachedChecklist | undefined {
  return view?.checklists.find(checklist => checklist.checkItems.some(item => item.id === itemId))
}

export function addPendingChecklist(view: CachedCardView, pendingId: string, name: string): CachedCardView {
  const checklist: CachedChecklist = {
    ...auditFields(pendingId),
    cardId: view.id,
    name,
    position: bottomPosition(view.checklists),
    isArchived: false,
    checkItems: [],
    pending: true,
  }
  return {
    ...view,
    checklists: [...view.checklists, checklist],
  }
}

export function settleChecklist(view: CachedCardView, pendingId: string, checklist: Checklist): CachedCardView {
  const others = view.checklists.filter(item => item.id !== pendingId)
  return {
    ...view,
    checklists: others.some(item => item.id === checklist.id)
      ? others
      : [...others, checklist],
  }
}

export function renameChecklist(view: CachedCardView, checklistId: string, name: string): CachedCardView {
  return mapChecklist(view, checklistId, checklist => ({ ...checklist, name }))
}

export function setChecklistArchived(view: CachedCardView, checklistId: string, isArchived: boolean): CachedCardView {
  return mapChecklist(view, checklistId, checklist => ({ ...checklist, isArchived }))
}

export function removeChecklist(view: CachedCardView, checklistId: string): CachedCardView {
  return {
    ...view,
    checklists: view.checklists.filter(checklist => checklist.id !== checklistId),
  }
}

function slotOf<T extends { id: string, position: number, createdAt: string }>(items: readonly T[], id: string): Slot<T> | undefined {
  const sorted = inOrder(items)
  const index = sorted.findIndex(item => item.id === id)
  if (index === -1)
    return undefined
  return {
    siblings: sorted.toSpliced(index, 1),
    index,
  }
}

export function checklistSlot(view: CachedCardView | undefined, checklistId: string): Slot<CachedChecklist> | undefined {
  return slotOf(openChecklists(view), checklistId)
}

export function checkItemSlot(view: CachedCardView | undefined, itemId: string): (Slot<CachedCheckItem> & { checklist: CachedChecklist }) | undefined {
  const checklist = checklistHolding(view, itemId)
  const slot = checklist && slotOf(checklist.checkItems, itemId)
  return slot && { ...slot, checklist }
}

export function relocateChecklist(view: CachedCardView, checklistId: string, index: number): CachedCardView {
  const { siblings } = checklistDestination(view, checklistId, index)
  return mapChecklist(view, checklistId, checklist => ({
    ...checklist,
    position: estimatePosition(siblings, index),
  }))
}

export function placeChecklist(view: CachedCardView, checklistId: string, position: number): CachedCardView {
  return mapChecklist(view, checklistId, checklist => ({ ...checklist, position }))
}

export function addPendingCheckItem(view: CachedCardView, checklistId: string, pendingId: string, name: string): CachedCardView {
  return mapChecklist(view, checklistId, (checklist) => {
    const item: CachedCheckItem = {
      ...auditFields(pendingId),
      checklistId,
      name,
      position: bottomPosition(checklist.checkItems),
      isChecked: false,
      pending: true,
    }
    return {
      ...checklist,
      checkItems: [...checklist.checkItems, item],
    }
  })
}

export function settleCheckItem(view: CachedCardView, pendingId: string, item: CheckItem): CachedCardView {
  return mapChecklists(view, (checklist) => {
    const others = checklist.checkItems.filter(other => other.id !== pendingId)
    const add = checklist.id === item.checklistId && !others.some(other => other.id === item.id)
    return {
      ...checklist,
      checkItems: add
        ? [...others, item]
        : others,
    }
  })
}

export function patchCheckItem(view: CachedCardView, itemId: string, fields: Partial<Pick<CheckItem, "name" | "isChecked">>): CachedCardView {
  return mapCheckItem(view, itemId, item => ({
    ...item,
    ...fields,
  }))
}

export function removeCheckItem(view: CachedCardView, itemId: string): CachedCardView {
  return mapChecklists(view, checklist => ({
    ...checklist,
    checkItems: checklist.checkItems.filter(item => item.id !== itemId),
  }))
}

function destination<T extends { id: string }>(sorted: readonly T[], id: string, requestedIndex: number): Slot<T> {
  const siblings = sorted.filter(item => item.id !== id)
  return {
    siblings,
    index: Math.min(requestedIndex, siblings.length),
  }
}

export function checkItemDestination(view: CachedCardView | undefined, itemId: string, checklistId: string, requestedIndex: number): Slot<CachedCheckItem> {
  return destination(inOrder(findChecklist(view, checklistId)?.checkItems ?? []), itemId, requestedIndex)
}

export function checklistDestination(view: CachedCardView | undefined, checklistId: string, requestedIndex: number): Slot<CachedChecklist> {
  return destination(openChecklists(view), checklistId, requestedIndex)
}

export function relocateCheckItem(view: CachedCardView, itemId: string, checklistId: string, index: number): CachedCardView {
  const item = checklistHolding(view, itemId)?.checkItems.find(other => other.id === itemId)
  if (!item)
    return view
  return mapChecklists(view, (checklist) => {
    const others = checklist.checkItems.filter(other => other.id !== itemId)
    if (checklist.id !== checklistId) {
      return others.length === checklist.checkItems.length
        ? checklist
        : { ...checklist, checkItems: others }
    }
    return {
      ...checklist,
      checkItems: [
        ...others,
        {
          ...item,
          checklistId,
          position: estimatePosition(inOrder(others), index),
        },
      ],
    }
  })
}

export function placeCheckItem(view: CachedCardView, itemId: string, position: number): CachedCardView {
  return mapCheckItem(view, itemId, item => ({ ...item, position }))
}

export function attachmentCountOf(view: CachedCardView): Pick<CachedCardView, "attachmentCount"> {
  return { attachmentCount: view.attachments.length }
}

export function attachmentFace(view: CachedCardView): Pick<CachedCardView, "attachmentCount" | "cover"> {
  return {
    ...attachmentCountOf(view),
    cover: view.cover,
  }
}

export function addPendingLink(view: CachedCardView, pendingId: string, url: string, name: string): CachedCardView {
  const link: CachedAttachment = {
    ...auditFields(pendingId),
    cardId: view.id,
    kind: "Link",
    name: name === ""
      ? url
      : name,
    url,
    fileName: null,
    mimeType: null,
    bytes: null,
    pending: true,
  }
  return {
    ...view,
    attachments: [link, ...view.attachments],
  }
}

export function settleAttachment(view: CachedCardView, attachment: Attachment, pendingId?: string): CachedCardView {
  return {
    ...view,
    attachments: [
      attachment,
      ...view.attachments.filter(item => item.id !== attachment.id && item.id !== pendingId),
    ],
  }
}

export function renameAttachment(view: CachedCardView, attachmentId: string, name: string): CachedCardView {
  return {
    ...view,
    attachments: view.attachments.map(item => item.id === attachmentId
      ? { ...item, name }
      : item),
  }
}

/** laneway-api drops the cover with its attachment, and leaves no color behind. */
export function removeAttachment(view: CachedCardView, attachmentId: string): CachedCardView {
  return {
    ...view,
    attachments: view.attachments.filter(item => item.id !== attachmentId),
    cover: view.cover?.attachmentId === attachmentId
      ? null
      : view.cover,
  }
}
