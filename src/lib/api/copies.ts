import type { Card } from "@/types/api/card"
import type { CopyCardRequest } from "@/types/api/copy"
import { apiClient } from "@/lib/api/client"

export async function copyCard(cardId: string, request: CopyCardRequest): Promise<Card> {
  return apiClient.post(`/cards/${encodeURIComponent(cardId)}/copies`, request)
}
