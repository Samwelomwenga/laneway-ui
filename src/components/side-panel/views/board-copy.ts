import type { BoardAddingMembers, BoardCommenting, BoardVisibility } from "@/types/api/board"

export const BOARD_VISIBILITY: Record<BoardVisibility, string> = {
  Private: "Only board members can see it.",
  Workspace: "Everyone in the workspace can see it.",
  Public: "Anyone signed in to Laneway can see it.",
}

export const BOARD_COMMENTING: Record<BoardCommenting, string> = {
  Disabled: "Nobody",
  Members: "Admins and normal members",
  Observers: "Every board member, observers too",
  Workspace: "Board members and anyone in the workspace",
  Public: "Anyone who can see the board",
}

export const BOARD_ADDING_MEMBERS: Record<BoardAddingMembers, string> = {
  Admins: "Admins",
  Members: "Admins and normal members",
}
