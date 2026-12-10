import type { WorkspaceSection } from "@/types/workspace"

export function workspaceHref(workspaceId: string): string {
  return `/w/${encodeURIComponent(workspaceId)}`
}

export function workspaceSettingsHref(workspaceId: string, section?: WorkspaceSection): string {
  const settings = `${workspaceHref(workspaceId)}/settings`
  return section === undefined
    ? settings
    : `${settings}/${section}`
}

export function boardHref(workspaceId: string, boardId: string): string {
  return `${workspaceHref(workspaceId)}/b/${encodeURIComponent(boardId)}`
}

export function cardHref(workspaceId: string, boardId: string, cardId: string): string {
  return `${boardHref(workspaceId, boardId)}/c/${encodeURIComponent(cardId)}`
}
