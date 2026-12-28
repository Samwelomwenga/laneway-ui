import type { Profile } from "@/types/api/user"

export const ada: Profile = {
  id: "ada-id",
  username: "ada",
  email: "ada@laneway.test",
  pendingEmail: null,
  pendingEmailExpiresAt: null,
  deletionDate: null,
  hasPassword: true,
  googleLinkedAt: null,
  googleUnlinkableAt: null,
  firstName: "Ada",
  lastName: "Odhiambo",
  language: "en-KE",
  timeZone: "Africa/Nairobi",
  location: null,
  phoneNumber: null,
  bio: null,
  profilePictureUrl: null,
}

export const adaWithGoogleOnly: Profile = {
  ...ada,
  hasPassword: false,
  googleLinkedAt: "2026-12-01T09:00:00Z",
}
