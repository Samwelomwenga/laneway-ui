import type { LabelColor } from "@/lib/label-colors"
import type { BoardAddingMembers, BoardCommenting, BoardVisibility } from "@/types/api/board"
import type { BoardCopyKeep, CopyKeep } from "@/types/api/copy"
import type { WorkspaceVisibility } from "@/types/api/workspace"
import { z } from "zod"
import { LABEL_COLOR_KEYS } from "@/lib/label-colors"

/** These repeat laneway-api's `Shared/FieldLimits.cs`. Nothing keeps the two in step. */
export const NAME_MAX_LENGTH = 100

export const CARD_TITLE_MAX_LENGTH = 500

export const CHECK_ITEM_NAME_MAX_LENGTH = 500

export const CARD_DESCRIPTION_MAX_LENGTH = 10_000

export const LABEL_NAME_MAX_LENGTH = 50

export const BOARD_DESCRIPTION_MAX_LENGTH = 1000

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

export const WORKSPACE_DESCRIPTION_MAX_LENGTH = 1000

export const createWorkspaceSchema = z.object({
  name: nameField(NAME_MAX_LENGTH),
  visibility: z.enum(["Private", "Public"] as const satisfies readonly WorkspaceVisibility[]),
})

export const workspaceSchema = createWorkspaceSchema.extend({
  description: z.string().max(WORKSPACE_DESCRIPTION_MAX_LENGTH, {
    error: nameCopy.tooLong(WORKSPACE_DESCRIPTION_MAX_LENGTH),
  }),
})

export const createBoardSchema = z.object({
  name: nameField(NAME_MAX_LENGTH),
  visibility: z.enum(["Private", "Workspace", "Public"] as const satisfies readonly BoardVisibility[]),
})

export const renameBoardSchema = z.object({
  name: textField(NAME_MAX_LENGTH, "Name the board."),
})

export const boardDescriptionSchema = z.object({
  description: z.string().max(BOARD_DESCRIPTION_MAX_LENGTH, {
    error: nameCopy.tooLong(BOARD_DESCRIPTION_MAX_LENGTH),
  }),
})

export function deleteWorkspaceSchema(name: string) {
  return z.object({
    confirmation: z.literal(name),
  })
}

export const boardSettingsSchema = z.object({
  visibility: createBoardSchema.shape.visibility,
  commenting: z.enum([
    "Disabled",
    "Members",
    "Observers",
    "Workspace",
    "Public",
  ] as const satisfies readonly BoardCommenting[]),
  addingMembers: z.enum(["Admins", "Members"] as const satisfies readonly BoardAddingMembers[]),
  selfJoin: z.boolean(),
})

export const createListSchema = z.object({
  name: nameField(NAME_MAX_LENGTH),
})

export const createCardSchema = z.object({
  title: textField(CARD_TITLE_MAX_LENGTH, "Enter a title."),
})

export const cardTitleSchema = createCardSchema.shape.title

const LABEL_COLOR_VALUES = LABEL_COLOR_KEYS as [LabelColor, ...LabelColor[]]

/** laneway-api takes a label with a color and no name, but not one with neither. */
export const labelSchema = z.object({
  name: z.string().trim().max(LABEL_NAME_MAX_LENGTH, {
    error: nameCopy.tooLong(LABEL_NAME_MAX_LENGTH),
  }),
  color: z.enum(LABEL_COLOR_VALUES).or(z.literal("none")),
}).refine(({ name, color }) => name !== "" || color !== "none", {
  path: ["name"],
  error: "Enter a name, or pick a color.",
})

export const checklistNameSchema = nameField(NAME_MAX_LENGTH)

export const createCheckItemSchema = z.object({
  name: nameField(CHECK_ITEM_NAME_MAX_LENGTH),
})

export const ATTACHMENT_NAME_MAX_LENGTH = 256

export const LINK_URL_MAX_LENGTH = 2048

export const attachmentNameSchema = nameField(ATTACHMENT_NAME_MAX_LENGTH)

function isWebAddress(value: string) {
  return URL.canParse(value) && ["http:", "https:"].includes(new URL(value).protocol)
}

export const linkSchema = z.object({
  url: textField(LINK_URL_MAX_LENGTH, "Enter a link.")
    .refine(isWebAddress, { error: "Enter a link that starts with http:// or https://." }),
  name: z.string().trim().max(ATTACHMENT_NAME_MAX_LENGTH, {
    error: nameCopy.tooLong(ATTACHMENT_NAME_MAX_LENGTH),
  }),
})

export const COMMENT_MAX_LENGTH = 10_000

export const COMMENT_COUNTER_FROM = 9000

export const commentSchema = z.object({
  text: textField(COMMENT_MAX_LENGTH, "Write a comment."),
})

export const COPY_KEEP_PARTS = ["labels", "checklists", "attachments"] as const satisfies readonly CopyKeep[]

export const cardPlacementSchema = z.object({
  listId: z.string(),
  index: z.number().int().nonnegative(),
})

export const cardCopySchema = cardPlacementSchema.extend({
  title: z.string().trim().max(CARD_TITLE_MAX_LENGTH, {
    error: nameCopy.tooLong(CARD_TITLE_MAX_LENGTH),
  }),
  keep: z.array(z.enum(COPY_KEEP_PARTS)),
})

export type CardCopy = z.infer<typeof cardCopySchema>

export const listCopySchema = z.object({
  name: z.string().trim().max(NAME_MAX_LENGTH, {
    error: nameCopy.tooLong(NAME_MAX_LENGTH),
  }),
  boardId: z.string(),
  keep: z.array(z.enum(COPY_KEEP_PARTS)),
})

export type ListCopy = z.infer<typeof listCopySchema>

export const BOARD_COPY_KEEP_PARTS = ["cards", ...COPY_KEEP_PARTS] as const satisfies readonly BoardCopyKeep[]

const NEEDS_CARDS = new Set<BoardCopyKeep>(["checklists", "attachments"])

export function needsCards(part: BoardCopyKeep): boolean {
  return NEEDS_CARDS.has(part)
}

function dropPartsMissingCards(keep: readonly BoardCopyKeep[]): BoardCopyKeep[] {
  return keep.includes("cards")
    ? [...keep]
    : keep.filter(part => !needsCards(part))
}

export const boardCopySchema = z.object({
  name: z.string().trim().max(NAME_MAX_LENGTH, {
    error: nameCopy.tooLong(NAME_MAX_LENGTH),
  }),
  workspaceId: z.string().min(1, { error: "Pick a workspace." }),
  keep: z.array(z.enum(BOARD_COPY_KEEP_PARTS)).transform(dropPartsMissingCards),
})

export type BoardCopyFields = z.input<typeof boardCopySchema>

export type BoardCopy = z.output<typeof boardCopySchema>
