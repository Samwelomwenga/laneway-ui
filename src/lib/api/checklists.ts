import type { CheckItem, CheckItemMove, CheckItemName } from "@/types/api/check-item"
import type { Checklist, ChecklistName } from "@/types/api/checklist"
import type { Anchor } from "@/types/api/placement"
import { apiClient } from "@/lib/api/client"

function checklistPath(checklistId: string) {
  return `/checklists/${encodeURIComponent(checklistId)}`
}

function checkItemPath(checkItemId: string) {
  return `/check-items/${encodeURIComponent(checkItemId)}`
}

export async function createChecklist(cardId: string, checklist: ChecklistName): Promise<Checklist> {
  return apiClient.post(`/cards/${encodeURIComponent(cardId)}/checklists`, checklist)
}

export async function renameChecklist(checklistId: string, change: ChecklistName): Promise<Checklist> {
  return apiClient.put(checklistPath(checklistId), change)
}

export async function moveChecklist(checklistId: string, anchor: Anchor): Promise<Checklist> {
  return apiClient.put(`${checklistPath(checklistId)}/position`, anchor)
}

export async function setChecklistArchived(checklistId: string, value: boolean): Promise<void> {
  await apiClient.put(`${checklistPath(checklistId)}/archived`, { value })
}

export async function deleteChecklist(checklistId: string): Promise<void> {
  await apiClient.delete(checklistPath(checklistId))
}

export async function createCheckItem(checklistId: string, item: CheckItemName): Promise<CheckItem> {
  return apiClient.post(`${checklistPath(checklistId)}/check-items`, item)
}

export async function renameCheckItem(checkItemId: string, change: CheckItemName): Promise<CheckItem> {
  return apiClient.put(checkItemPath(checkItemId), change)
}

export async function moveCheckItem(checkItemId: string, move: CheckItemMove): Promise<CheckItem> {
  return apiClient.put(`${checkItemPath(checkItemId)}/position`, move)
}

export async function setCheckItemChecked(checkItemId: string, value: boolean): Promise<void> {
  await apiClient.put(`${checkItemPath(checkItemId)}/checked`, { value })
}

export async function deleteCheckItem(checkItemId: string): Promise<void> {
  await apiClient.delete(checkItemPath(checkItemId))
}
