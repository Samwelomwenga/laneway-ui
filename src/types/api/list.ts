import type { BoardCard } from "@/types/api/card"
import type { Color } from "@/types/api/color"
import type { Anchor } from "@/types/api/placement"

export type List = {
  id: string
  name: string
  position: number
  boardId: string
  color: Color | null
  isArchived: boolean
  createdAt: string
  updatedAt: string | null
  createdBy: string
  updatedBy: string | null
}

export type BoardList = List & {
  cards: BoardCard[]
}

export type NewList = {
  name: string
}

export type ListMove = Anchor & { boardId: string }

export type ListChange = {
  name: string
  color: Color | null
}
