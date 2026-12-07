type AttachmentKind = "Link" | "File"

export type Attachment = {
  id: string
  cardId: string
  kind: AttachmentKind
  name: string
  url: string | null
  fileName: string | null
  mimeType: string | null
  bytes: number | null
  createdAt: string
  updatedAt: string | null
  createdBy: string
  updatedBy: string | null
}
