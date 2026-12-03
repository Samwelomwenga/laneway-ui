import type { CalendarDay } from "@/lib/card-fields"
import type { LabelColor } from "@/lib/label-colors"
import type { BoardRole } from "@/lib/members"
import type { BoardView, BoardVisibility } from "@/types/api/board"
import type { BoardCard } from "@/types/api/card"
import type { BoardList } from "@/types/api/list"

export type BoardSummary = {
  id: string
  name: string
  visibility: BoardVisibility
  isArchived: boolean
}

export type BoardLabel = { id: string } & (
  | { name: string, color?: LabelColor }
  | { name?: undefined, color: LabelColor }
)

export type CardCover
  = | { kind: "color", color: LabelColor }
    | { kind: "image", src: string }

export type CardFaceData = {
  title: string
  cover?: CardCover
  labels?: BoardLabel[]
  due?: { date: CalendarDay, complete?: boolean, overdue?: boolean }
  checkItemCount?: number
  checkedItemCount?: number
  hasDescription?: boolean
  comments?: number
  attachments?: number
}

export type CheckItem = { id: string, name: string, checked: boolean }

type Pending = { pending?: true }

export type BoardCardData = CardFaceData & Pending & { id: string }

export type BoardListData = Pending & {
  id: string
  name: string
  color?: LabelColor
  cards: BoardCardData[]
}

export type CachedCard = BoardCard & Pending

export type CachedList = Omit<BoardList, "cards"> & Pending & { cards: CachedCard[] }

export type CachedBoardView = Omit<BoardView, "lists"> & { lists: CachedList[] }

export type BoardSnapshot = { previous: CachedBoardView | undefined }

export type BoardListMeta = Omit<BoardListData, "cards">

export type BoardMember = {
  id: string
  fullName: string
  username: string
  role: BoardRole
  guest?: boolean
}

type AddMembersSetting = "admins" | "members"

type CommentingSetting = "disabled" | "members" | "observers" | "workspace" | "public"

export type Viewer = {
  userId: string
  role: BoardRole | "none"
  commenting: CommentingSetting
  addingMembers: AddMembersSetting
}

export type BoardData = {
  name: string
  workspaceId: string
  lists: BoardListData[]
  labels: BoardLabel[]
  viewer: Viewer
}
