function createKeys<const Resource extends string>(resource: Resource) {
  const all = [resource] as const
  return {
    all,
    lists: () => [...all, "list"] as const,
    details: () => [...all, "detail"] as const,
    detail: (id: string) => [...all, "detail", id] as const,
  }
}

export const sessionKeys = createKeys("sessions")

const usernameBase = createKeys("username")

export const usernameKeys = {
  ...usernameBase,
  available: (name: string) => [...usernameBase.all, "available", name] as const,
}

const profileBase = createKeys("profile")

export const profileKeys = {
  ...profileBase,
  me: () => [...profileBase.all, "me"] as const,
}
