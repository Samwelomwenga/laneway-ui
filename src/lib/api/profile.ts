import type { Profile } from "@/types/api/user"
import { apiClient } from "@/lib/api/client"

export function fullName({ firstName, lastName }: Pick<Profile, "firstName" | "lastName">): string {
  return `${firstName} ${lastName}`.trim()
}

export async function getProfile(signal?: AbortSignal): Promise<Profile> {
  return apiClient.get<Profile>("/profile", { signal })
}
