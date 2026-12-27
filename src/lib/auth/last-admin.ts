import type { DeletionPreview } from "@/types/api/auth"
import { ApiError } from "@/lib/api/errors"

export function soleAdminPlaces({ soleAdminWorkspaces, soleAdminBoards }: DeletionPreview): string[] {
  return [
    ...soleAdminWorkspaces,
    ...soleAdminBoards,
  ].map(place => place.name)
}

export function refusedPlaces(error: Error | null): string[] {
  return error instanceof ApiError
    ? error.errors.filter(entry => entry.code === "lastAdmin").flatMap(entry => quotedName(entry.message) ?? [])
    : []
}

/** laneway-api names the place only inside its message, as `the board 'Roadmap'`. */
function quotedName(message: string): string | null {
  const first = message.indexOf("'")
  const last = message.lastIndexOf("'")
  return last > first
    ? message.slice(first + 1, last)
    : null
}
