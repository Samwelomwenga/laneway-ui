function createKeys<const Resource extends string>(resource: Resource) {
  const root = [resource] as const
  return {
    root,
    list: <Filters extends object>(filters?: Filters) => filters === undefined
      ? [...root, "list"] as const
      : [...root, "list", filters] as const,
    infinite: <Filters extends object>(filters?: Filters) => filters === undefined
      ? [...root, "infinite"] as const
      : [...root, "infinite", filters] as const,
    detail: (id: string) => [...root, "detail", id] as const,
  }
}

export const sessionKeys = createKeys("sessions")

export const workspaceKeys = createKeys("workspaces")

export const boardKeys = createKeys("boards")

export const boardSettingsKeys = createKeys("boardSettings")

export const archivedKeys = createKeys("archived")

export const boardMemberKeys = createKeys("boardMembers")

export const workspaceMemberKeys = createKeys("workspaceMembers")

export const boardAbilityKeys = createKeys("boardAbilities")

export const workspaceAbilityKeys = createKeys("workspaceAbilities")

export const inviteKeys = createKeys("invites")

export const listKeys = createKeys("lists")

export const cardKeys = createKeys("cards")

export const activityKeys = createKeys("activity")

export const copyJobKeys = createKeys("copyJobs")

export const dataExportKeys = createKeys("dataExport")

const usernameBase = createKeys("username")

export const usernameKeys = {
  ...usernameBase,
  available: (name: string) => [...usernameBase.root, "available", name] as const,
}

const googleSignUpBase = createKeys("googleSignUp")

export const googleSignUpKeys = {
  ...googleSignUpBase,
  prefill: () => [...googleSignUpBase.root, "prefill"] as const,
}

const profileBase = createKeys("profile")

export const profileKeys = {
  ...profileBase,
  me: () => [...profileBase.root, "me"] as const,
  deletionPreview: () => [...profileBase.root, "deletionPreview"] as const,
}
