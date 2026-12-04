import type { Anchor } from "@/types/api/placement"

export type CheckItem = {
  id: string
  checklistId: string
  name: string
  position: number
  isChecked: boolean
  createdAt: string
  updatedAt: string | null
  createdBy: string
  updatedBy: string | null
}

export type CheckItemName = { name: string }

export type CheckItemMove = Anchor & { checklistId: string }
