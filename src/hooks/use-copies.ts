import type { CardCopy, ListCopy } from "@/lib/board-schemas"
import type { Card } from "@/types/api/card"
import type { CopyJob } from "@/types/api/copy"
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useEffectEvent, useRef } from "react"
import { toastManager } from "@/components/ui/toast"
import { invalidateBoardAbilities } from "@/hooks/use-abilities"
import { invalidateWorkspaceBoards } from "@/hooks/use-boards"
import { copyCard, copyList, listCopyJobs } from "@/lib/api/copies"
import { ApiError, isGone } from "@/lib/api/errors"
import { addCard, cardCopyDestination } from "@/lib/board/board-cache"
import { readBoard, refetchBoard, updateBoard } from "@/lib/board/board-writes"
import { anchorFor, wasRenumbered } from "@/lib/board/placement"
import { newlyFinished } from "@/lib/copies/newly-finished"
import { attemptsSince, NO_POLLS, pollInterval } from "@/lib/copies/poll-interval"
import { copyJobKeys } from "@/lib/queries/keys"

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
        refetchBoard(queryClient, boardId)
      updateBoard(queryClient, boardId, view => addCard(view, card))
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 403)
        invalidateBoardAbilities(queryClient, boardId)
      if (isGone(error)) {
        toastManager.add({ title: error.message, type: "error" })
        refetchBoard(queryClient, boardId)
      }
    },
  })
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
      queryClient.setQueryData(copyJobQueries.list().queryKey, jobs => [
        job,
        ...(jobs ?? []).filter(known => known.id !== job.id),
      ])
      toastManager.add({
        title: `Copying ${name === ""
          ? sourceName
          : name}…`,
      })
    },
    onError: (error) => {
      if (isGone(error)) {
        toastManager.add({ title: error.message, type: "error" })
        refetchBoard(queryClient, boardId)
      }
    },
  })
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
          refetchBoard(queryClient, job.destinationId)
        if (job.status === "Succeeded" && job.kind === "Board")
          void invalidateWorkspaceBoards(queryClient, job.destinationId)
        finished(job)
      }
    })
  }, [queryClient])
}
