export type ArchivedKind = "cards" | "lists"

export type ArchivedItem = {
  id: string
  name: string
  listId?: string
}

export type ArchivedItemRef = {
  kind: ArchivedKind
  id: string
  name: string
}
