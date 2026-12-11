import type { Pending } from "@/types/board"

export type AttachmentTile = Pending & (
  | { kind: "file", id: string, name: string, fileName: string, bytes: number, image: boolean }
  | { kind: "link", id: string, name: string, url: string }
)

export type UploadFailure = { reason: string, retryable: boolean }

export type UploadTile = { id: string, name: string, failure?: UploadFailure }

export type LinkDraft = { url: string, name: string }

/** `failed` asks the caller to put the user's text back, because nothing explained the failure. */
export type WriteOutcome = "saved" | "refused" | "failed"

export type AttachmentEdits = {
  onUpload: (files: File[]) => void
  onAddLink: (link: LinkDraft) => Promise<WriteOutcome>
}

export type Uploads = {
  tiles: UploadTile[]
  onRetry: (uploadId: string) => void
  onDismiss: (uploadId: string) => void
}

export type TileEdits = {
  onRename?: (name: string) => Promise<WriteOutcome>
  onDelete?: () => void
  onMakeCover?: () => void
  onRemoveCover?: () => void
}
