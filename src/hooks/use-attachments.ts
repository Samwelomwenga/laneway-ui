import type { Mutation, MutationObserverOptions, QueryClient } from "@tanstack/react-query"
import type { Attachment } from "@/types/api/attachment"
import type { AttachmentTile, LinkDraft, UploadFailure, UploadTile, WriteOutcome } from "@/types/attachments"
import type { CardWriteSnapshot } from "@/types/board"
import { MutationObserver, useMutationState, useQueryClient } from "@tanstack/react-query"
import { toastManager } from "@/components/ui/toast"
import { addLink, contentUrl, deleteAttachment, refreshAttachmentAccess, renameAttachment, uploadAttachment } from "@/lib/api/attachments"
import { ApiError, SessionEndedError } from "@/lib/api/errors"
import { ALREADY_DELETED, checkCoverImage, checkFile } from "@/lib/attachments"
import { patchCard } from "@/lib/board/board-cache"
import { refetchBoard, toastWriteFailure, updateBoard } from "@/lib/board/board-writes"
import { addPendingLink, attachmentCountOf, attachmentFace, removeAttachment, renameAttachment as renameCachedAttachment, settleAttachment } from "@/lib/board/card-cache"
import { patchCardAndFace, readCard, restoreCardAndFace, updateCard } from "@/lib/board/card-writes"
import { cardKeys } from "@/lib/queries/keys"
import { runScopedAsync } from "@/lib/queries/scoped-mutation"

export function useOpenAttachment(cardId: string) {
  const queryClient = useQueryClient()

  return async (tile: AttachmentTile) => {
    try {
      await refreshAttachmentAccess(tile.id)
    }
    catch (error) {
      if (error instanceof SessionEndedError)
        return
      if (error instanceof ApiError && error.status === 404) {
        void queryClient.invalidateQueries({
          queryKey: cardKeys.detail(cardId),
        })
        toastManager.add({ title: ALREADY_DELETED, type: "error" })
        return
      }
      toastManager.add({ title: "Couldn't open the attachment.", type: "error" })
      return
    }
    window.location.assign(contentUrl(tile.id))
  }
}

type Upload = {
  uploadId: string
  file: File
  onUploaded?: (attachment: Attachment) => void
}

function uploadOf(mutation: Mutation<unknown, Error, unknown>): Upload | undefined {
  return mutation.state.variables as Upload | undefined
}

const KEEP_UNTIL_DISMISSED = Infinity

const uploadKey = (cardId: string) => ["attachments", "upload", cardId]

function uploadFailure(error: Error): UploadFailure {
  const refused = (reason: string) => ({ reason, retryable: false })
  if (error instanceof ApiError) {
    if (error.status === 413) {
      return refused(error.hasCode("tooLarge")
        ? error.message
        : "This file is over 10 MB.")
    }
    if (error.hasCode("limitReached"))
      return refused("This card already has 100 attachments.")
    if (error.hasCode("typeNotAllowed") || error.hasCode("archived"))
      return refused(error.message)
  }
  return { reason: "Couldn't upload this file.", retryable: true }
}

function findUpload(queryClient: QueryClient, cardId: string, uploadId: string) {
  return queryClient.getMutationCache()
    .findAll({
      mutationKey: uploadKey(cardId),
    })
    .find(mutation => uploadOf(mutation)?.uploadId === uploadId)
}

function forgetUpload(queryClient: QueryClient, cardId: string, uploadId: string) {
  const mutation = findUpload(queryClient, cardId, uploadId)
  if (mutation)
    queryClient.getMutationCache().remove(mutation)
}

export function useUploadAttachment(boardId: string, cardId: string) {
  const queryClient = useQueryClient()

  function start(file: File, onUploaded?: Upload["onUploaded"]) {
    const options: MutationObserverOptions<Attachment, Error, Upload> = {
      mutationKey: uploadKey(cardId),
      gcTime: KEEP_UNTIL_DISMISSED,
      mutationFn: async ({ file }) => uploadAttachment(cardId, file),
      meta: {
        lostChange: ({ file }: Upload) => `Upload ${file.name}`,
      },
      onSuccess: (attachment, { uploadId, onUploaded }) => {
        forgetUpload(queryClient, cardId, uploadId)
        updateCard(queryClient, cardId, view => settleAttachment(view, attachment))
        const view = readCard(queryClient, cardId)
        if (view)
          updateBoard(queryClient, boardId, board => patchCard(board, cardId, attachmentCountOf(view)))
        else
          refetchBoard(queryClient, boardId)
        onUploaded?.(attachment)
      },
      onError: (error, { uploadId }) => {
        if (error instanceof SessionEndedError)
          forgetUpload(queryClient, cardId, uploadId)
        if (error instanceof ApiError && error.status === 403) {
          forgetUpload(queryClient, cardId, uploadId)
          toastManager.add({ title: error.message, type: "error" })
        }
      },
    }
    new MutationObserver(queryClient, options)
      .mutate({
        uploadId: crypto.randomUUID(),
        file,
        onUploaded,
      })
      .catch(() => {})
  }

  function startChecked(file: File, check: (file: File) => string | null, onUploaded?: Upload["onUploaded"]) {
    const refusal = check(file)
    if (refusal === null)
      start(file, onUploaded)
    else
      toastManager.add({ title: refusal, type: "error" })
  }

  return {
    upload: (files: readonly File[]) => {
      for (const file of files)
        startChecked(file, checkFile)
    },
    uploadCover: (file: File, onUploaded: (attachment: Attachment) => void) => startChecked(file, checkCoverImage, onUploaded),
    retry: (uploadId: string) => {
      const mutation = findUpload(queryClient, cardId, uploadId)
      const upload = mutation && uploadOf(mutation)
      forgetUpload(queryClient, cardId, uploadId)
      if (upload)
        start(upload.file, upload.onUploaded)
    },
    dismiss: (uploadId: string) => forgetUpload(queryClient, cardId, uploadId),
  }
}

function toUploadTile(mutation: Mutation<unknown, Error, unknown>): UploadTile | undefined {
  const { status, error } = mutation.state
  const upload = uploadOf(mutation)
  if (upload === undefined)
    return undefined
  if (status === "pending")
    return { id: upload.uploadId, name: upload.file.name }
  if (status === "error" && error !== null) {
    return {
      id: upload.uploadId,
      name: upload.file.name,
      failure: uploadFailure(error),
    }
  }
  return undefined
}

/** Newest first, like the attachments laneway-api sends. The mutation cache keeps the order they started in. */
export function useUploads(cardId: string): UploadTile[] {
  return useMutationState({
    filters: {
      mutationKey: uploadKey(cardId),
    },
    select: toUploadTile,
  }).filter(tile => tile !== undefined).toReversed()
}

function toastLacksApiReason(error: Error) {
  return !(error instanceof SessionEndedError) && !(error instanceof ApiError && [403, 404, 409].includes(error.status))
}

async function outcomeOf(write: Promise<unknown>): Promise<WriteOutcome> {
  try {
    await write
    return "saved"
  }
  catch (error) {
    return error instanceof Error && toastLacksApiReason(error)
      ? "failed"
      : "refused"
  }
}

function toastAttachmentFailure(error: Error, fallback: string) {
  if (error instanceof ApiError && error.status === 404) {
    toastManager.add({ title: ALREADY_DELETED, type: "error" })
    return
  }
  toastWriteFailure(error, fallback)
}

type AttachmentWrite<TData, TVariables> = MutationObserverOptions<TData, Error, TVariables, CardWriteSnapshot> & {
  lostChange: (variables: TVariables) => string
  failure: string
}

function useAttachmentWrite<TData, TVariables>(boardId: string, cardId: string) {
  const queryClient = useQueryClient()
  return {
    queryClient,
    run: async ({ lostChange, failure, ...options }: AttachmentWrite<TData, TVariables>, variables: TVariables) =>
      outcomeOf(runScopedAsync<TData, TVariables, CardWriteSnapshot>(queryClient, `card:${cardId}`, {
        ...options,
        meta: { lostChange },
        onError: (error, _variables, snapshot) => {
          restoreCardAndFace(queryClient, boardId, cardId, snapshot)
          toastAttachmentFailure(error, failure)
        },
      }, variables)),
  }
}

type NewLinkRequest = LinkDraft & { pendingId: string }

export function useAddLink(boardId: string, cardId: string) {
  const { queryClient, run } = useAttachmentWrite<Attachment, NewLinkRequest>(boardId, cardId)
  return async ({ url, name }: LinkDraft) => run({
    mutationFn: async ({ url, name }) => addLink(cardId, name === ""
      ? { url }
      : { url, name }),
    lostChange: ({ url, name }) => `Add the link ${name === ""
      ? url
      : name}`,
    failure: "Couldn't add the link.",
    onMutate: async ({ pendingId, url, name }) =>
      patchCardAndFace(queryClient, boardId, cardId, view => addPendingLink(view, pendingId, url, name), attachmentCountOf),
    onSuccess: (attachment, { pendingId }) => {
      updateCard(queryClient, cardId, view => settleAttachment(view, attachment, pendingId))
    },
  }, { pendingId: `pending-${crypto.randomUUID()}`, url, name })
}

type AttachmentRef = { attachmentId: string, name: string }

type AttachmentRenameRequest = AttachmentRef & { to: string }

export function useRenameAttachment(boardId: string, cardId: string) {
  const { queryClient, run } = useAttachmentWrite<Attachment, AttachmentRenameRequest>(boardId, cardId)
  return async (attachment: AttachmentRef, to: string) => run({
    mutationFn: async ({ attachmentId, to }) => renameAttachment(attachmentId, { name: to }),
    lostChange: ({ name }) => `Rename the attachment ${name}`,
    failure: "Couldn't rename the attachment.",
    onMutate: async ({ attachmentId, to }) =>
      patchCardAndFace(queryClient, boardId, cardId, view => renameCachedAttachment(view, attachmentId, to), attachmentCountOf),
  }, { ...attachment, to })
}

export function useDeleteAttachment(boardId: string, cardId: string) {
  const { queryClient, run } = useAttachmentWrite<void, AttachmentRef>(boardId, cardId)
  return (attachment: AttachmentRef) => void run({
    mutationFn: async ({ attachmentId }) => deleteAttachment(attachmentId),
    lostChange: ({ name }) => `Delete the attachment ${name}`,
    failure: "Couldn't delete the attachment.",
    onMutate: async ({ attachmentId }) =>
      patchCardAndFace(queryClient, boardId, cardId, view => removeAttachment(view, attachmentId), attachmentFace),
  }, attachment)
}
