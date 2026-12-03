import type { BoardVisibility } from "@/types/api/board"
import type { WorkspaceVisibility } from "@/types/api/workspace"
import { z } from "zod"

/** These repeat laneway-api's `Shared/FieldLimits.cs`. Nothing keeps the two in step. */
export const NAME_MAX_LENGTH = 100

export const CARD_TITLE_MAX_LENGTH = 500

export const CHECK_ITEM_NAME_MAX_LENGTH = 500

export const nameCopy = {
  empty: "Enter a name.",
  tooLong: (limit: number) => `Use ${limit} characters or fewer.`,
} as const

function textField(limit: number, empty: string) {
  return z
    .string()
    .trim()
    .min(1, { error: empty })
    .max(limit, {
      error: nameCopy.tooLong(limit),
    })
}

function nameField(limit: number) {
  return textField(limit, nameCopy.empty)
}

export const createWorkspaceSchema = z.object({
  name: nameField(NAME_MAX_LENGTH),
  visibility: z.enum(["Private", "Public"] as const satisfies readonly WorkspaceVisibility[]),
})

export const createBoardSchema = z.object({
  name: nameField(NAME_MAX_LENGTH),
  visibility: z.enum(["Private", "Workspace", "Public"] as const satisfies readonly BoardVisibility[]),
})

export const createListSchema = z.object({
  name: nameField(NAME_MAX_LENGTH),
})

export const createCardSchema = z.object({
  title: textField(CARD_TITLE_MAX_LENGTH, "Enter a title."),
})

export const createCheckItemSchema = z.object({
  name: nameField(CHECK_ITEM_NAME_MAX_LENGTH),
})
