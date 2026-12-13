import type { Card, CardChange, CardMove, CardView, CoverChange, NewCard } from "@/types/api/card"
import { apiClient } from "@/lib/api/client"

function cardPath(cardId: string) {
  return `/cards/${encodeURIComponent(cardId)}`
}

export async function getCard(cardId: string, signal?: AbortSignal): Promise<CardView> {
  return apiClient.get(cardPath(cardId), { signal })
}

export async function createCard(listId: string, card: NewCard): Promise<Card> {
  return apiClient.post(`/lists/${encodeURIComponent(listId)}/cards`, card)
}

export async function updateCard(cardId: string, change: CardChange): Promise<Card> {
  return apiClient.put(cardPath(cardId), change)
}

export async function moveCard(cardId: string, move: CardMove): Promise<Card> {
  return apiClient.put(`${cardPath(cardId)}/position`, move)
}

export async function addCardLabel(cardId: string, labelId: string): Promise<void> {
  await apiClient.post(`${cardPath(cardId)}/labels/${encodeURIComponent(labelId)}`)
}

export async function removeCardLabel(cardId: string, labelId: string): Promise<void> {
  await apiClient.delete(`${cardPath(cardId)}/labels/${encodeURIComponent(labelId)}`)
}

export async function archiveCard(cardId: string): Promise<void> {
  await apiClient.put(`${cardPath(cardId)}/archived`, { value: true })
}

export async function restoreCard(cardId: string): Promise<void> {
  await apiClient.put(`${cardPath(cardId)}/archived`, { value: false })
}

export async function deleteCard(cardId: string): Promise<void> {
  await apiClient.delete(cardPath(cardId))
}

export async function setCover(cardId: string, cover: CoverChange): Promise<void> {
  await apiClient.put(`${cardPath(cardId)}/cover`, cover)
}
