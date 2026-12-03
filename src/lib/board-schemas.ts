import type { BoardVisibility } from "@/types/api/board"
import type { WorkspaceVisibility } from "@/types/api/workspace"
import { z } from "zod"

export const NAME_MAX_LENGTH = 100

export const nameCopy = {
  empty: "Enter a name.",
  tooLong: (limit: number) => `Use ${limit} characters or fewer.`,
} as const

function nameField(limit: number) {
  return z
    .string()
    .trim()
    .min(1, { error: nameCopy.empty })
    .max(limit, {
      error: nameCopy.tooLong(limit),
    })
}

export const createWorkspaceSchema = z.object({
  name: nameField(NAME_MAX_LENGTH),
  visibility: z.enum(["Private", "Public"] as const satisfies readonly WorkspaceVisibility[]),
})

export const createBoardSchema = z.object({
  name: nameField(NAME_MAX_LENGTH),
  visibility: z.enum(["Private", "Workspace", "Public"] as const satisfies readonly BoardVisibility[]),
})
