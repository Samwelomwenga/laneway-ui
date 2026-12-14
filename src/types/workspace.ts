/** `boardOnly` marks a workspace the user only reaches through a board they sit on. */
export type WorkspaceItem = {
  id: string
  name: string
  boardOnly: boolean
}

export type WorkspaceSection = "general" | "members" | "invites" | "activity" | "leave" | "delete"

export type GeneralFieldErrors = Partial<Record<"name" | "description", string>>
