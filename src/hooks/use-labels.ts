import type { Label, LabelChange } from "@/types/api/label"
import type { LabelRefusal } from "@/types/board"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ApiError } from "@/lib/api/errors"
import { createLabel, deleteLabel, updateLabel } from "@/lib/api/labels"
import { addLabel, removeLabel, replaceLabel } from "@/lib/board/board-cache"
import { readBoard, refetchBoard, toastWriteFailure, updateBoard } from "@/lib/board/board-writes"

type LabelRename = { labelId: string, from: string, name: string }

type LabelRef = { labelId: string, name: string }

/** laneway-api's refusal of a name, or of an unnamed color, that the board already has. */
export function duplicateLabelRefusal(error: unknown): LabelRefusal | undefined {
  if (!(error instanceof ApiError) || error.status !== 409)
    return undefined
  const duplicate = error.errors.find(field => field.code === "duplicate")
  if (!duplicate)
    return undefined
  return {
    field: duplicate.field === "color"
      ? "color"
      : "name",
    message: duplicate.message,
  }
}

function shownBeside(error: Error) {
  return duplicateLabelRefusal(error) !== undefined
}

export function useCreateLabel(boardId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (label: LabelChange) => createLabel(boardId, label),
    meta: {
      lostChange: ({ name, color }: LabelChange) => `Create the label ${name || color}`,
    },
    onSuccess: (label: Label) => {
      updateBoard(queryClient, boardId, view => addLabel(view, label))
    },
    onError: (error, { name, color }) => {
      void refetchBoard(queryClient, boardId)
      if (!shownBeside(error))
        toastWriteFailure(error, `Couldn't create the label ${name || color}.`)
    },
  })
}

export function useRenameLabel(boardId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ labelId, name }: LabelRename) => {
      const color = readBoard(queryClient, boardId)?.labels.find(label => label.id === labelId)?.color ?? null
      return updateLabel(labelId, { name, color })
    },
    meta: {
      lostChange: ({ from, name }: LabelRename) => `Rename the label ${from} to ${name}`,
    },
    onSuccess: (label: Label) => {
      updateBoard(queryClient, boardId, view => replaceLabel(view, label))
    },
    onError: (error, { from }) => {
      void refetchBoard(queryClient, boardId)
      if (!shownBeside(error))
        toastWriteFailure(error, `Couldn't rename the label ${from}.`)
    },
  })
}

export function useDeleteLabel(boardId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ labelId }: LabelRef) => deleteLabel(labelId),
    meta: {
      lostChange: ({ name }: LabelRef) => `Delete the label ${name}`,
    },
    onSuccess: (_reply, { labelId }) => {
      updateBoard(queryClient, boardId, view => removeLabel(view, labelId))
    },
    onError: (error, { name }) => {
      void refetchBoard(queryClient, boardId)
      toastWriteFailure(error, `Couldn't delete the label ${name}.`)
    },
  })
}
