import type { Session } from "@/types/api/auth"
import { apiClient } from "@/lib/api/client"

export async function listSessions(signal?: AbortSignal): Promise<Session[]> {
  return apiClient.get<Session[]>("/auth/sessions", { signal })
}

/** Ending this device's session clears its cookies. Any other session leaves them alone. */
export async function endSession(sessionId: string): Promise<void> {
  return apiClient.post(`/auth/sessions/${encodeURIComponent(sessionId)}/sign-out`)
}

export async function signOutEverywhere(): Promise<void> {
  return apiClient.post("/auth/sign-out-everywhere")
}
