import type { CheckItem } from "@/types/api/check-item"

export type Checklist = {
  id: string
  cardId: string
  name: string
  position: number
  isArchived: boolean
  checkItems: CheckItem[]
  createdAt: string
  updatedAt: string | null
  createdBy: string
  updatedBy: string | null
}

export type ChecklistName = { name: string }
