export type Profile = {
  id: string
  username: string
  email: string
  /** Set while an email change waits for its link. laneway-api leaves out expired changes. */
  pendingEmail: string | null
  pendingEmailExpiresAt: string | null
  deletionDate: string | null
  timeZone: string
  firstName: string
  lastName: string
  profilePictureUrl: string | null
}
