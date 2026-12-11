import type { BoardVisibility } from "@/types/api/board"
import type { Color } from "@/types/api/color"
import type { BoardRole } from "@/types/api/membership"
import type { WorkspaceVisibility } from "@/types/api/workspace"

export type ActivityType
  = | "CreateWorkspace"
    | "UpdateWorkspace"
    | "DeleteWorkspace"
    | "CreateBoard"
    | "UpdateBoard"
    | "UpdateBoardSettings"
    | "ArchiveBoard"
    | "RestoreBoard"
    | "MoveBoard"
    | "DeleteBoard"
    | "CopyBoard"
    | "CreateList"
    | "UpdateList"
    | "ArchiveList"
    | "RestoreList"
    | "MoveList"
    | "DeleteList"
    | "CopyList"
    | "CreateCard"
    | "UpdateCard"
    | "ArchiveCard"
    | "RestoreCard"
    | "MoveCard"
    | "DeleteCard"
    | "CopyCard"
    | "AddLabelToCard"
    | "RemoveLabelFromCard"
    | "UpdateCardCover"
    | "CreateLabel"
    | "UpdateLabel"
    | "DeleteLabel"
    | "CreateChecklist"
    | "UpdateChecklist"
    | "MoveChecklist"
    | "ArchiveChecklist"
    | "RestoreChecklist"
    | "DeleteChecklist"
    | "CreateCheckItem"
    | "UpdateCheckItem"
    | "MoveCheckItem"
    | "CheckCheckItem"
    | "UncheckCheckItem"
    | "DeleteCheckItem"
    | "AddAttachment"
    | "UpdateAttachment"
    | "DeleteAttachment"
    | "Comment"
    | "AddMember"
    | "RemoveMember"
    | "ChangeMemberRole"

export type ActivityActor = {
  id: string
  username: string
  firstName: string
  lastName: string
}

type NamedRef = { id: string, name: string }

type ColoredRef = NamedRef & { color?: Color }

type CardRef = { id: string, title: string }

type AttachmentRef = NamedRef & { kind: "Link" | "File" }

type Position = { old: number, new: number }

type Completion = { old: boolean, new: boolean }

type Cover = { attachment?: AttachmentRef, color?: Color }

type LabelSwap = { from: ColoredRef, to: ColoredRef, created: boolean }

type Kept = "Labels" | "Checklists" | "Attachments" | "Cards"

type CommentingSetting = "Disabled" | "Members" | "Observers" | "Workspace" | "Public"

type WorkspaceRole = "Admin" | "Normal"

type InWorkspace = { actor: ActivityActor, workspace: NamedRef }

type OnBoard = InWorkspace & { board: NamedRef }

type InList = OnBoard & { list: ColoredRef }

type OnCard = InList & { card: CardRef }

type OnChecklist = OnCard & { checklist: NamedRef }

type OnCheckItem = OnChecklist & { checkItem: NamedRef }

type OnMember = InWorkspace & { board?: NamedRef, member: ActivityActor }

/** Each `old` key is present only when that field changed. */
export type ActivityData = {
  CreateWorkspace: InWorkspace
  UpdateWorkspace: InWorkspace & { old: { name?: string, description?: string | null, visibility?: WorkspaceVisibility } }
  DeleteWorkspace: InWorkspace
  CreateBoard: OnBoard
  UpdateBoard: OnBoard & { old: { name?: string, description?: string | null } }
  UpdateBoardSettings: OnBoard & { old: { commenting?: CommentingSetting, addingMembers?: "Admins" | "Members", selfJoin?: boolean, visibility?: BoardVisibility } }
  ArchiveBoard: OnBoard
  RestoreBoard: OnBoard
  MoveBoard: OnBoard & { from: { workspace: NamedRef } }
  DeleteBoard: OnBoard
  CopyBoard: OnBoard & { source: NamedRef, from?: { workspace: NamedRef }, keep: Kept[] }
  CreateList: InList
  UpdateList: InList & { old: { name?: string, color?: Color | null } }
  ArchiveList: InList
  RestoreList: InList
  MoveList: InList & { position: Position, from?: { workspace?: NamedRef, board: NamedRef }, createdLabels?: ColoredRef[] }
  DeleteList: InList
  CopyList: InList & { source: ColoredRef, from?: { workspace?: NamedRef, board: NamedRef }, keep: Kept[], createdLabels?: ColoredRef[] }
  CreateCard: OnCard & { labels?: ColoredRef[] }
  UpdateCard: OnCard & {
    labels?: ColoredRef[]
    old: {
      title?: string
      description?: string | null
      dueDate?: string | null
      isDueComplete?: boolean
      startDate?: string | null
      dueReminderMinutes?: number | null
      labels?: ColoredRef[]
    }
    completion?: Completion
  }
  ArchiveCard: OnCard
  RestoreCard: OnCard
  MoveCard: OnCard & { position: Position, from?: { workspace?: NamedRef, board?: NamedRef, list: ColoredRef }, labelSwaps?: LabelSwap[] }
  DeleteCard: OnCard
  CopyCard: OnCard & { source: CardRef, from?: { workspace?: NamedRef, board?: NamedRef, list: ColoredRef }, keep: Kept[], labelSwaps?: LabelSwap[] }
  AddLabelToCard: OnCard & { label: ColoredRef }
  RemoveLabelFromCard: OnCard & { label: ColoredRef }
  UpdateCardCover: OnCard & { cover?: Cover, old?: Cover }
  CreateLabel: OnBoard & { label: ColoredRef }
  UpdateLabel: OnBoard & { label: ColoredRef, old: { name?: string, color?: Color | null } }
  DeleteLabel: OnBoard & { label: ColoredRef }
  CreateChecklist: OnChecklist
  UpdateChecklist: OnChecklist & { old: { name?: string } }
  MoveChecklist: OnChecklist & { position: Position }
  ArchiveChecklist: OnChecklist & { completion?: Completion }
  RestoreChecklist: OnChecklist & { completion?: Completion }
  DeleteChecklist: OnChecklist
  CreateCheckItem: OnCheckItem & { completion?: Completion }
  UpdateCheckItem: OnCheckItem & { old: { name?: string } }
  MoveCheckItem: OnCheckItem & { position: Position, from?: { checklist: NamedRef } }
  CheckCheckItem: OnCheckItem & { completion?: Completion }
  UncheckCheckItem: OnCheckItem & { completion?: Completion }
  DeleteCheckItem: OnCheckItem & { completion?: Completion }
  AddAttachment: OnCard & { attachment: AttachmentRef }
  UpdateAttachment: OnCard & { attachment: AttachmentRef, old: { name?: string } }
  DeleteAttachment: OnCard & { attachment: AttachmentRef, wasCover?: true }
  Comment: OnCard
  AddMember: OnMember & { role: BoardRole | WorkspaceRole }
  RemoveMember: OnMember & { role: BoardRole | WorkspaceRole }
  ChangeMemberRole: OnMember & { role: { old: BoardRole | WorkspaceRole, new: BoardRole | WorkspaceRole } }
}

type EntryBase = {
  id: string
  createdAt: string
  createdBy: string
  workspaceId: string | null
  boardId: string | null
  listId: string | null
  cardId: string | null
  fromWorkspaceId: string | null
  fromBoardId: string | null
  fromListId: string | null
}

type KnownEntry = {
  [T in ActivityType]: EntryBase & {
    type: T
    data: ActivityData[T]
    text: T extends "Comment" ? string : null
    updatedAt: T extends "Comment" ? string | null : null
  }
}[ActivityType]

type UnknownEntry = EntryBase & {
  type: string
  data: { actor: ActivityActor }
  text: string | null
  updatedAt: string | null
}

export type ActivityEntry = KnownEntry | UnknownEntry

export type ActivityFilters = Readonly<{
  workspaceId?: string
  boardId?: string
  cardId?: string
  type?: ActivityType
}>

export type ActivityPage = Readonly<{
  pageNumber: number
  /** Page 1's newest `createdAt`, so entries written since page 1 loaded don't shift later pages. */
  before?: string
}>
