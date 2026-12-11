import type { Attachment } from "@/types/api/attachment"
import { apiClient } from "@/lib/api/client"

function attachmentPath(attachmentId: string) {
  return `/attachments/${encodeURIComponent(attachmentId)}`
}

export function contentUrl(attachmentId: string): string {
  return `/api/v1${attachmentPath(attachmentId)}/content`
}

async function getAttachment(attachmentId: string, signal?: AbortSignal): Promise<Attachment> {
  return apiClient.get(attachmentPath(attachmentId), { signal })
}

export async function refreshAttachmentAccess(attachmentId: string): Promise<void> {
  await getAttachment(attachmentId)
}
