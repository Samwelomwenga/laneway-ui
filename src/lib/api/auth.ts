import { apiClient } from "@/lib/api/client"

type UsernameAvailability = { available: boolean }

export async function usernameAvailable(name: string, { signal }: { signal?: AbortSignal } = {}): Promise<boolean> {
  const reply = await apiClient.get<UsernameAvailability>("/auth/username-available", {
    params: { username: name },
    signal,
    refresh: false,
  })
  return reply.available
}
