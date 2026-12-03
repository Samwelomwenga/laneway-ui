export function workspaceHref(workspaceId: string): string {
  return `/w/${encodeURIComponent(workspaceId)}`
}

export function boardHref(workspaceId: string, boardId: string): string {
  return `${workspaceHref(workspaceId)}/b/${encodeURIComponent(boardId)}`
}
