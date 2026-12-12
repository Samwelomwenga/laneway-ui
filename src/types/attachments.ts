import type { Pending } from "@/types/board"
import type { RestoreText } from "@/types/conversation"

export type AttachmentTile = Pending & (
  | { kind: "file", id: string, name: string, fileName: string, bytes: number, image: boolean }
  | { kind: "link", id: string, name: string, url: string }
)

export type UploadFailure = { reason: string, retryable: boolean }

export type UploadTile = { id: string, name: string, failure?: UploadFailure }

export type LinkDraft = { url: string, name: string }

export type AttachmentEdits = {
  onUpload: (files: File[]) => void
  onAddLink: (link: LinkDraft, restore: RestoreText) => void
}

export type Uploads = {
  tiles: UploadTile[]
  onRetry: (uploadId: string) => void
  onDismiss: (uploadId: string) => void
}

export type TileEdits = {
  onRename?: (name: string, restore: RestoreText) => void
  onDelete?: () => void
  onMakeCover?: () => void
  onRemoveCover?: () => void
}
