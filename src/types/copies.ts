type BoardChoice = {
  id: string
  name: string
}

export type WorkspaceBoardChoices = {
  workspaceId: string
  workspaceName: string
  boards: BoardChoice[]
}

export type DestinationAccess
  = | { state: "checking" }
    | { state: "allowed" }
    | { state: "unknown" }
    | { state: "denied", reason: string | undefined }
