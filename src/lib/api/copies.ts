import type { Card } from "@/types/api/card"
import type { CopyBoardRequest, CopyCardRequest, CopyJob, CopyListRequest } from "@/types/api/copy"
import { apiClient } from "@/lib/api/client"

export async function copyCard(cardId: string, request: CopyCardRequest): Promise<Card> {
  return apiClient.post(`/cards/${encodeURIComponent(cardId)}/copies`, request)
}

export async function copyList(listId: string, request: CopyListRequest): Promise<CopyJob> {
  return apiClient.post(`/lists/${encodeURIComponent(listId)}/copies`, request)
}

export async function copyBoard(boardId: string, request: CopyBoardRequest): Promise<CopyJob> {
  return apiClient.post(`/boards/${encodeURIComponent(boardId)}/copies`, request)
}

export async function listCopyJobs(signal?: AbortSignal): Promise<CopyJob[]> {
  return apiClient.get("/copy-jobs", { signal })
}

export async function dismissCopyJob(jobId: string): Promise<void> {
  await apiClient.delete(`/copy-jobs/${encodeURIComponent(jobId)}`)
}
