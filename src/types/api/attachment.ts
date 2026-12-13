type AttachmentStamps = {
  id: string
  cardId: string
  name: string
  createdAt: string
  updatedAt: string | null
  createdBy: string
  updatedBy: string | null
}

export type Attachment = AttachmentStamps & (
  | { kind: "Link", url: string, fileName: null, mimeType: null, bytes: null }
  | { kind: "File", url: null, fileName: string, mimeType: string, bytes: number }
)

export type NewLink = { url: string, name?: string }

export type AttachmentRename = { name: string }
