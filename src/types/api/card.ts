import type { Color } from "@/types/api/color"
import type { Anchor } from "@/types/api/placement"

export type CardCover
  = | { attachmentId: null, color: Color, url: null }
    | { attachmentId: string, color: null, url: string }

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

export type CardMove = Anchor & { listId: string }

export type NewCard = {
  title: string
  isDueComplete: boolean
}
