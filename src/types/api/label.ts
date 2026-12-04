import type { Color } from "@/types/api/color"

export type Label = {
  id: string
  /** `""` for a label that only has a color. */
  name: string
  boardId: string
  color: Color | null
  createdAt: string
  updatedAt: string | null
  createdBy: string
  updatedBy: string | null
}

export type LabelChange = {
  name: string
  color: Color | null
}
