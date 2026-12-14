import type { CopyJobKind, CopyJobStatus } from "@/types/api/copy"

export type CopyJobRow = {
  id: string
  kind: CopyJobKind
  sourceName: string | undefined
  destinationName: string
  status: CopyJobStatus
  error: string | undefined
  openHref: string | undefined
}

export type MenuDot = "running" | "finished"

export type CopyFormState = Readonly<{
  pending: boolean
  error: Error | null
}>

export type WorkspaceChoice = {
  id: string
  name: string
}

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
