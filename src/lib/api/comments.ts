import type { ActivityEntry } from "@/types/api/activity"
import { apiClient } from "@/lib/api/client"

function commentPath(commentId: string) {
  return `/comments/${encodeURIComponent(commentId)}`
}

export async function createComment(cardId: string, text: string): Promise<ActivityEntry> {
  return apiClient.post(`/cards/${encodeURIComponent(cardId)}/comments`, { text })
}

export async function editComment(commentId: string, text: string): Promise<ActivityEntry> {
  return apiClient.put(commentPath(commentId), { text })
}

export async function deleteComment(commentId: string): Promise<void> {
  await apiClient.delete(commentPath(commentId))
}
