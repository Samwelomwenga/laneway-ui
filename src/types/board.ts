import type { InfiniteData } from "@tanstack/react-query"
import type { Placement } from "@/lib/board/placement"
import type { CalendarDay } from "@/lib/card-fields"
import type { LabelColor } from "@/lib/label-colors"
import type { BoardRole } from "@/lib/members"
import type { Attachment } from "@/types/api/attachment"
import type { BoardView, BoardVisibility } from "@/types/api/board"
import type { BoardCard, CardView } from "@/types/api/card"
import type { CheckItem as WireCheckItem } from "@/types/api/check-item"
import type { Checklist } from "@/types/api/checklist"
import type { BoardList } from "@/types/api/list"
import type { Role, BoardMember as WireBoardMember } from "@/types/api/membership"
import type { PagedResponse } from "@/types/api/paging"
import type { AttachmentEdits, AttachmentTile, TileEdits } from "@/types/attachments"

export type MoveDestination = Omit<Placement, "total">

export type MoveList = { id: string, name: string, count: number }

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
    | { kind: "image", attachmentId: string }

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

export type Pending = { pending?: true }

export type CheckItem = Pending & { id: string, name: string, checked: boolean }

export type ChecklistData = Pending & {
  id: string
  name: string
  archived: boolean
  items: CheckItem[]
}

export type BoardCardData = CardFaceData & Pending & { id: string }

export type BoardListData = Pending & {
  id: string
  name: string
  color?: LabelColor
  cards: BoardCardData[]
}

export type CachedCard = BoardCard & Pending

export type CardFields = Partial<Pick<CachedCard, "title" | "hasDescription" | "dueDate" | "isDueComplete" | "cover" | "checkItemCount" | "checkedItemCount" | "attachmentCount">>

export type CachedList = Omit<BoardList, "cards"> & Pending & { cards: CachedCard[] }

export type CachedBoardView = Omit<BoardView, "lists"> & { lists: CachedList[] }

export type BoardSnapshot = { previous: CachedBoardView | undefined }

export type CardWriteSnapshot = BoardSnapshot & { previousCard: CachedCardView | undefined }

export type MemberPages = InfiniteData<PagedResponse<WireBoardMember>>

export type MembersSnapshot = { previous: MemberPages | undefined }

export type CachedCheckItem = WireCheckItem & Pending

export type CachedChecklist = Omit<Checklist, "checkItems"> & Pending & { checkItems: CachedCheckItem[] }

export type CachedAttachment = Attachment & Pending

export type CachedCardView = Omit<CardView, "checklists" | "attachments"> & { checklists: CachedChecklist[], attachments: CachedAttachment[] }

export type BoardListMeta = Omit<BoardListData, "cards">

export type BoardMember = {
  id: string
  fullName: string
  username: string
  pictureUrl?: string | null
  role: BoardRole
  guest?: boolean
  pendingDeletion?: boolean
}

export type Viewer = {
  userId: string
  role: Role
}

export type BoardData = {
  name: string
  description: string
  visibility: BoardVisibility
  isArchived: boolean
  workspaceId: string
  lists: BoardListData[]
  labels: BoardLabel[]
}

export type MemberWrite = Promise<
  | { status: "saved" }
  | { status: "refused", message: string }
  | { status: "failed" }
>

export type MemberEdits = {
  onChangeRole?: (member: BoardMember, role: BoardRole) => MemberWrite
  onRemove?: (member: BoardMember) => MemberWrite
  onLeave?: () => MemberWrite
}

export type LabelRefusal = { field: "name" | "color", message: string }

type LabelWrite = Promise<
  | { status: "saved" }
  | ({ status: "refused" } & LabelRefusal)
  | { status: "failed" }
>

export type DescriptionState
  = | { status: "loading" }
    | { status: "failed", retry: () => void }
    | { status: "loaded", text: string }

export type LabelEdits = {
  onCreate: (label: { name: string, color: LabelColor | undefined }) => LabelWrite
  onRename: (labelId: string, name: string) => LabelWrite
  onDelete: (labelId: string) => void
}

export type ChecklistEdits = {
  onCreate: (name: string) => void
  onRename: (checklistId: string, name: string) => void
  onMove: (checklistId: string, index: number) => void
  onArchive: (checklistId: string) => void
  onRestore: (checklistId: string) => void
  onDelete: (checklistId: string) => void
  onCreateItem: (checklistId: string, name: string) => void
  onToggleItem: (itemId: string, checked: boolean) => void
  onRenameItem: (itemId: string, name: string) => void
  onMoveItem: (itemId: string, checklistId: string, index: number) => void
  onDeleteItem: (itemId: string) => void
}

export type CoverEdits = {
  onChange: (cover: CardCover | undefined) => void
  onUpload?: (file: File) => void
}

export type CardEdits = {
  onRename?: (title: string) => void
  onDescriptionChange?: (description: string) => void
  onDueChange?: (date: CalendarDay | undefined) => void
  onDueCompleteChange?: (complete: boolean) => void
  onToggleLabel?: (label: BoardLabel, on: boolean) => void
  labelEdits?: LabelEdits
  checklistEdits?: ChecklistEdits
  attachmentEdits?: AttachmentEdits
  tileEdits?: (tile: AttachmentTile) => TileEdits
  coverEdits?: CoverEdits
  onMove?: (card: BoardCardData, from: Placement, to: MoveDestination) => void
  onCopy?: () => void
}
