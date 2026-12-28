import type { EditableProfile, Profile } from "@/types/api/user"
import { apiClient } from "@/lib/api/client"

export function fullName({ firstName, lastName }: Pick<Profile, "firstName" | "lastName">): string {
  return `${firstName} ${lastName}`.trim()
}

export async function getProfile(signal?: AbortSignal): Promise<Profile> {
  return apiClient.get<Profile>("/profile", { signal })
}

/** laneway-api's PUT /profile clears an optional field the body leaves out, and refuses a body that has a read-only field. */
export async function updateProfile(change: Partial<EditableProfile>): Promise<Profile> {
  const { username, firstName, lastName, language, timeZone, location, phoneNumber, bio, profilePictureUrl } = await getProfile()
  const fields: EditableProfile = {
    username,
    firstName,
    lastName,
    language,
    timeZone,
    location,
    phoneNumber,
    bio,
    profilePictureUrl,
    ...change,
  }
  return apiClient.put<Profile>("/profile", fields)
}
