export type WorkspaceVisibility = "Private" | "Public"

/** A workspace where the user only sits on a board comes back as just its id and name. */
export type WorkspaceSummary = {
  id: string
  name: string
}

export type Workspace = WorkspaceSummary & {
  description: string
  visibility: WorkspaceVisibility
  createdAt: string
  updatedAt: string | null
  createdBy: string
  updatedBy: string | null
}

export type NewWorkspace = {
  name: string
  visibility: WorkspaceVisibility
}

export type WorkspaceChange = {
  name: string
  description: string
  visibility: WorkspaceVisibility
}
