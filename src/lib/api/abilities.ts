import type { Abilities } from "@/types/api/membership"
import { apiClient } from "@/lib/api/client"

export async function getBoardAbilities(boardId: string, signal?: AbortSignal): Promise<Abilities> {
  return apiClient.get(`/boards/${encodeURIComponent(boardId)}/abilities`, { signal })
}
