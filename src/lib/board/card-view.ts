import type { Attachment } from "@/types/api/attachment"
import type { AttachmentTile } from "@/types/attachments"
import type { CachedCardView, CachedChecklist, ChecklistData } from "@/types/board"
import { IMAGE_TYPES } from "@/lib/attachments"
import { inOrder } from "@/lib/board/placement"

function toChecklist(checklist: CachedChecklist): ChecklistData {
  return {
    id: checklist.id,
    name: checklist.name,
    archived: checklist.isArchived,
    items: inOrder(checklist.checkItems).map(item => ({
      id: item.id,
      name: item.name,
      checked: item.isChecked,
      ...(item.pending && { pending: true }),
    })),
    ...(checklist.pending && { pending: true }),
  }
}

function toAttachmentTile(attachment: Attachment): AttachmentTile {
  const { id, name } = attachment
  if (attachment.kind === "Link") {
    return {
      kind: "link",
      id,
      name,
      url: attachment.url,
    }
  }
  return {
    kind: "file",
    id,
    name,
    fileName: attachment.fileName,
    bytes: attachment.bytes,
    image: IMAGE_TYPES.has(attachment.mimeType),
  }
}

type CardBody = {
  description: string
  checklists: ChecklistData[]
  attachments: AttachmentTile[]
}

export function toCardBody(view: CachedCardView): CardBody {
  const sorted = inOrder(view.checklists)
  return {
    description: view.description,
    checklists: [
      ...sorted.filter(checklist => !checklist.isArchived),
      ...sorted.filter(checklist => checklist.isArchived),
    ].map(toChecklist),
    attachments: view.attachments.map(toAttachmentTile),
  }
}
