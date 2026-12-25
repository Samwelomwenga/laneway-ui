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

export type PasswordReset = { token: string, newPassword: string }

export type EmailChangeUndo = { token: string, recentPassword: string, newPassword: string }

export type EmailChange = { password: string, newEmail: string }

export type PasswordChange = { currentPassword: string, newPassword: string }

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
