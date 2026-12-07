import type { Label, LabelChange } from "@/types/api/label"
import { apiClient } from "@/lib/api/client"

export async function createLabel(boardId: string, label: LabelChange): Promise<Label> {
  return apiClient.post(`/boards/${encodeURIComponent(boardId)}/labels`, label)
}

export async function updateLabel(labelId: string, change: LabelChange): Promise<Label> {
  return apiClient.put(`/labels/${encodeURIComponent(labelId)}`, change)
}

export async function deleteLabel(labelId: string): Promise<void> {
  await apiClient.delete(`/labels/${encodeURIComponent(labelId)}`)
}
