export type Credentials = { email: string, password: string }

export type NewUser = {
  firstName: string
  lastName: string
  username: string
  email: string
  password: string
  language: string
  timeZone: string
  termsVersion: string
  ageConfirmed: boolean
}

export type GoogleSignUpPrefill = {
  email: string
  emailTrusted: boolean
  firstName: string | null
  lastName: string | null
  photoUrl: string | null
  returnTo: string
}

export type NewGoogleUser = Omit<NewUser, "email" | "password"> & { keepPhoto: boolean }

export type GoogleReturnPlace = "Profile" | "Email" | "Password" | "Leave" | "PendingDeletion" | "AcceptTerms"

export type GoogleUrl = { url: string }

export type PasswordReset = { token: string, newPassword: string }

export type EmailChangeUndo = { token: string, recentPassword: string, newPassword: string }

export type EmailChange = { newEmail: string } & ProofOfUser

export type PasswordChange = { currentPassword: string, newPassword: string }

export type FirstPassword = { newPassword: string }

export type CurrentPassword = { password: string }

/** Left out by a user with no password, whose Google confirmation takes its place. */
export type ProofOfUser = { password: string | undefined }

type Place = { id: string, name: string }

export type DeletionPreview = {
  email: string
  deletionDate: string
  soleMemberWorkspaces: Place[]
  soleAdminWorkspaces: Place[]
  soleAdminBoards: Place[]
}

export type Session = {
  id: string
  createdAt: string
  lastUsedAt: string
  expiresAt: string
  userAgent: string
  current: boolean
}
