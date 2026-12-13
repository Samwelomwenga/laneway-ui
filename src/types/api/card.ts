import type { Attachment } from "@/types/api/attachment"
import type { Checklist } from "@/types/api/checklist"
import type { Color } from "@/types/api/color"
import type { Anchor } from "@/types/api/placement"

export type CardCover
  = | { attachmentId: null, color: Color, url: null }
    | { attachmentId: string, color: null, url: string }

/** `{}` clears the cover. */
export type CoverChange = { attachmentId: string } | { color: Color } | Record<string, never>

export type BoardCard = {
  id: string
  title: string
  hasDescription: boolean
  dueDate: string | null
  position: number
  listId: string
  isDueComplete: boolean
  startDate: string | null
  dueReminderMinutes: number | null
  isArchived: boolean
  labelIds: string[]
  checkItemCount: number
  checkedItemCount: number
  attachmentCount: number
  commentCount: number
  cover: CardCover | null
  createdAt: string
  updatedAt: string | null
  createdBy: string
  updatedBy: string | null
}

export type Card = Omit<BoardCard, "hasDescription"> & {
  description: string
}

export type CardView = Card & {
  checklists: Checklist[]
  attachments: Attachment[]
}

/** laneway-api replaces every field, and an absent `labelIds` clears the card's labels. */
export type CardChange = {
  title: string
  description: string
  dueDate: string | null
  isDueComplete: boolean
  startDate: string | null
  dueReminderMinutes: number | null
  labelIds: string[]
}

export type CardMove = Anchor & { listId: string }

export type NewCard = {
  title: string
  isDueComplete: boolean
}
