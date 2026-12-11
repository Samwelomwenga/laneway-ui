import { apiClient } from "@/lib/api/client"

export async function unsubscribeInvites({ token }: { token: string }): Promise<void> {
  await apiClient.post("/invites/unsubscribe", { token }, { refresh: false })
}
