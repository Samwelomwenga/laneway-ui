import type { Card, NewCard } from "@/types/api/card"
import { apiClient } from "@/lib/api/client"

export async function createCard(listId: string, card: NewCard): Promise<Card> {
  return apiClient.post(`/lists/${encodeURIComponent(listId)}/cards`, card)
}

export async function archiveCard(cardId: string): Promise<void> {
  await apiClient.put(`/cards/${encodeURIComponent(cardId)}/archived`, { value: true })
}
