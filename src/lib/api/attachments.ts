import type { Attachment, AttachmentRename, NewLink } from "@/types/api/attachment"
import { apiClient } from "@/lib/api/client"

function attachmentPath(attachmentId: string) {
  return `/attachments/${encodeURIComponent(attachmentId)}`
}

function cardAttachmentsPath(cardId: string) {
  return `/cards/${encodeURIComponent(cardId)}/attachments`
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

/** laneway-api reads the form as a stream and refuses a `name` part after `file`. */
export async function uploadAttachment(cardId: string, file: File, name?: string): Promise<Attachment> {
  const form = new FormData()
  if (name !== undefined)
    form.append("name", name)
  form.append("file", file)
  return apiClient.post(cardAttachmentsPath(cardId), form)
}

export async function addLink(cardId: string, link: NewLink): Promise<Attachment> {
  return apiClient.post(cardAttachmentsPath(cardId), link)
}

export async function renameAttachment(attachmentId: string, change: AttachmentRename): Promise<Attachment> {
  return apiClient.put(attachmentPath(attachmentId), change)
}

export async function deleteAttachment(attachmentId: string): Promise<void> {
  await apiClient.delete(attachmentPath(attachmentId))
}
