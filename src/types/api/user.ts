export type EditableProfile = {
  username: string
  firstName: string
  lastName: string
  language: string
  timeZone: string
  location: string | null
  phoneNumber: string | null
  bio: string | null
  profilePictureUrl: string | null
}

export type Profile = {
  id: string
  email: string
  /** Set while an email change waits for its link. laneway-api leaves out expired changes. */
  pendingEmail: string | null
  pendingEmailExpiresAt: string | null
  deletionDate: string | null
  hasPassword: boolean
  googleLinkedAt: string | null
  /** Null when no date holds back an unlink. */
  googleUnlinkableAt: string | null
} & EditableProfile
