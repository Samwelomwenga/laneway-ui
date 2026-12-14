import type { QueryClient } from "@tanstack/react-query"
import type { BoardCopy, CardCopy, ListCopy } from "@/lib/board-schemas"
import type { Card } from "@/types/api/card"
import type { CopyJob } from "@/types/api/copy"
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useEffectEvent, useRef, useSyncExternalStore } from "react"
import { toastManager } from "@/components/ui/toast"
import { invalidateBoardAbilities, invalidateWorkspaceAbilities, refetchFindsBoardGone } from "@/hooks/use-abilities"
import { invalidateWorkspaceBoards, useBoardGone } from "@/hooks/use-boards"
import { copyBoard, copyCard, copyList, dismissCopyJob, listCopyJobs } from "@/lib/api/copies"
import { ApiError, isGone } from "@/lib/api/errors"
import { addCard, cardCopyDestination } from "@/lib/board/board-cache"
import { readBoard, refetchBoard, toastWriteFailure, updateBoard } from "@/lib/board/board-writes"
import { anchorFor, wasRenumbered } from "@/lib/board/placement"
import { newlyFinished } from "@/lib/copies/newly-finished"
import { attemptsSince, NO_POLLS, pollInterval } from "@/lib/copies/poll-interval"
import { forgetSeen, seenSnapshot, subscribeSeen } from "@/lib/copies/seen"
import { copyJobKeys, workspaceKeys } from "@/lib/queries/keys"
import { runScoped } from "@/lib/queries/scoped-mutation"

const copyJobQueries = {
  list: () => queryOptions({
    queryKey: copyJobKeys.list(),
    queryFn: async ({ signal }) => listCopyJobs(signal),
  }),
}

export function useCopyCard(boardId: string, cardId: string) {
  const queryClient = useQueryClient()
  return useMutation<Card, Error, CardCopy>({
    scope: { id: `card:${cardId}` },
    mutationFn: async ({ title, listId, index, keep }) => {
      const { siblings, index: at } = cardCopyDestination(readBoard(queryClient, boardId), listId, index)
      return copyCard(cardId, {
        listId,
        ...anchorFor(siblings, at),
        ...(title !== "" && { title }),
        keep,
      })
    },
    meta: {
      lostChange: () => "Copy the card",
    },
    onSuccess: (card, { listId, index }) => {
      const { siblings, index: at } = cardCopyDestination(readBoard(queryClient, boardId), listId, index)
      if (card.listId !== listId || wasRenumbered(siblings, at, card.position))
        void refetchBoard(queryClient, boardId)
      updateBoard(queryClient, boardId, view => addCard(view, card))
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 403)
        invalidateBoardAbilities(queryClient, boardId)
      if (isGone(error)) {
        toastManager.add({ title: error.message, type: "error" })
        void refetchBoard(queryClient, boardId)
      }
    },
  })
}

function started(queryClient: QueryClient, job: CopyJob, name: string) {
  queryClient.setQueryData(copyJobQueries.list().queryKey, jobs => [
    job,
    ...(jobs ?? []).filter(known => known.id !== job.id),
  ])
  toastManager.add({ title: `Copying ${name}…` })
}

type ListCopyWrite = ListCopy & { sourceName: string }

export function useCopyList(boardId: string, listId: string) {
  const queryClient = useQueryClient()
  return useMutation<CopyJob, Error, ListCopyWrite>({
    scope: { id: `list:${listId}` },
    mutationFn: async ({ name, boardId: destinationId, keep }) => copyList(listId, {
      boardId: destinationId,
      ...(name !== "" && { name }),
      keep,
    }),
    meta: {
      lostChange: () => "Copy the list",
    },
    onSuccess: (job, { name, sourceName }) => {
      started(queryClient, job, name === ""
        ? sourceName
        : name)
    },
    onError: (error) => {
      if (isGone(error)) {
        toastManager.add({ title: error.message, type: "error" })
        void refetchBoard(queryClient, boardId)
      }
    },
  })
}

type BoardCopyWrite = BoardCopy & { sourceName: string }

export function useCopyBoard(boardId: string, sourceWorkspaceId: string) {
  const queryClient = useQueryClient()
  const gone = useBoardGone()
  return useMutation<CopyJob, Error, BoardCopyWrite>({
    scope: { id: `board:${boardId}` },
    mutationFn: async ({ name, workspaceId, keep }) => copyBoard(boardId, {
      workspaceId,
      ...(name !== "" && { name }),
      keep,
    }),
    meta: {
      lostChange: () => "Copy the board",
    },
    onSuccess: (job, { name, sourceName }) => {
      started(queryClient, job, name === ""
        ? sourceName
        : name)
    },
    onError: async (error, { workspaceId }) => {
      if (error instanceof ApiError && error.status === 403)
        invalidateWorkspaceAbilities(queryClient, workspaceId)
      if (!isGone(error))
        return
      if (await refetchFindsBoardGone(queryClient, boardId)) {
        gone(error, sourceWorkspaceId)
        return
      }
      toastManager.add({ title: error.message, type: "error" })
      void queryClient.invalidateQueries({
        queryKey: workspaceKeys.infinite(),
      })
    },
  })
}

/** Reads the jobs `CopyJobWatch` polls, without polling again. */
export function useCopyJobList() {
  return useQuery(copyJobQueries.list()).data
}

export function useSeenCopyJobs(userId: string): ReadonlySet<string> {
  const snapshot = useSyncExternalStore(subscribeSeen, () => seenSnapshot(userId), () => "")
  return new Set(snapshot.split(" ").filter(id => id !== ""))
}

export function useDismissCopyJob(userId: string) {
  const queryClient = useQueryClient()
  const { queryKey } = copyJobQueries.list()
  return (jobId: string) => {
    runScoped<void, string, { previous: CopyJob[] | undefined }>(queryClient, `copyJob:${jobId}`, {
      mutationFn: async (id) => {
        try {
          await dismissCopyJob(id)
        }
        catch (error) {
          if (!isGone(error))
            throw error
        }
      },
      meta: {
        lostChange: () => "Dismiss a copy",
      },
      onMutate: async (id) => {
        await queryClient.cancelQueries({ queryKey })
        const previous = queryClient.getQueryData(queryKey)
        queryClient.setQueryData(queryKey, jobs => jobs?.filter(job => job.id !== id))
        return { previous }
      },
      onSuccess: (_data, id) => forgetSeen(userId, id),
      onError: (error, _id, snapshot) => {
        if (snapshot?.previous !== undefined)
          queryClient.setQueryData(queryKey, snapshot.previous)
        void queryClient.invalidateQueries({ queryKey })
        toastWriteFailure(error, "Couldn't dismiss the copy.", [])
      },
    }, jobId)
  }
}

export function useCopyJobs(onFinished: (job: CopyJob) => void) {
  const queryClient = useQueryClient()
  const clockRef = useRef(NO_POLLS)
  const finished = useEffectEvent(onFinished)

  useQuery({
    ...copyJobQueries.list(),
    refetchInterval: (query) => {
      const jobs = query.state.data ?? []
      const { clock, attempt } = attemptsSince(clockRef.current, jobs, query.state.dataUpdateCount)
      clockRef.current = clock
      return pollInterval(jobs, attempt)
    },
  })

  useEffect(() => {
    const { queryKey } = copyJobQueries.list()
    let previous = queryClient.getQueryData(queryKey)
    return queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== "updated" || event.action.type !== "success")
        return
      const next = queryClient.getQueryData(queryKey)
      if (next === undefined || next === previous)
        return
      const done = previous === undefined
        ? []
        : newlyFinished(previous, next)
      previous = next
      for (const job of done) {
        if (job.status === "Succeeded" && job.kind === "List")
          void refetchBoard(queryClient, job.destinationId)
        if (job.status === "Succeeded" && job.kind === "Board")
          void invalidateWorkspaceBoards(queryClient, job.destinationId)
        finished(job)
      }
    })
  }, [queryClient])
}
