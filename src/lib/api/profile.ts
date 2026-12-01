import { apiClient } from "@/lib/api/client"

export type Profile = {
  id: string
  username: string
  email: string
  /** Set while an email change waits for its link. laneway-api leaves out expired changes. */
  pendingEmail: string | null
  pendingEmailExpiresAt: string | null
  timeZone: string
  firstName: string
  lastName: string
  profilePictureUrl: string | null
}

export function fullName({ firstName, lastName }: Pick<Profile, "firstName" | "lastName">): string {
  return `${firstName} ${lastName}`.trim()
}

export async function getProfile(signal?: AbortSignal): Promise<Profile> {
  return apiClient.get<Profile>("/profile", { signal })
}
