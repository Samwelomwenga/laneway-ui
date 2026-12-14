"use client"

import type { CopyJob } from "@/types/api/copy"
import type { BoardData } from "@/types/board"
import type { CopyJobRow, DestinationAccess, MenuDot, WorkspaceChoice } from "@/types/copies"
import { useState } from "react"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { CopyBoardForm } from "@/components/copies/copy-board-form"
import { Skeleton } from "@/components/ui/skeleton"
import { useWorkspaceAbility } from "@/hooks/use-abilities"
import { useFirstBoardPages } from "@/hooks/use-boards"
import { useCopyBoard, useCopyJobList, useDismissCopyJob, useSeenCopyJobs } from "@/hooks/use-copies"
import { useWorkspaces } from "@/hooks/use-workspaces"
import { isGone } from "@/lib/api/errors"
import { destinationAccess } from "@/lib/copies/destination-access"
import { isFinished } from "@/lib/copies/newly-finished"
import { markSeen } from "@/lib/copies/seen"
import { boardHref } from "@/lib/routes"

type BoardCopyJobs = Readonly<{
  rows: CopyJobRow[]
  dot: MenuDot | undefined
  onDismiss: (jobId: string) => void
  markFinishedSeen: () => void
}>

export function useBoardCopyJobs(boardId: string, boardIfLoaded: BoardData | undefined, userIdIfLoaded: string | undefined, menuShown: boolean): BoardCopyJobs {
  const jobs = useCopyJobList() ?? []
  const fromHere = boardIfLoaded === undefined
    ? []
    : jobs.filter(job => job.boardId === boardId)
  const workspaces = useWorkspaces().data ?? []
  const intoOtherBoards = fromHere.some(job => job.kind === "List" && job.destinationId !== boardId)
  const boards = useFirstBoardPages(intoOtherBoards
    ? workspaces.map(workspace => workspace.id)
    : []).flat()
  const seen = useSeenCopyJobs(userIdIfLoaded ?? "")
  const onDismiss = useDismissCopyJob(userIdIfLoaded ?? "")

  function markFinishedSeen() {
    const finished = fromHere.filter(job => isFinished(job.status)).map(job => job.id)
    if (userIdIfLoaded !== undefined && finished.length > 0)
      markSeen(userIdIfLoaded, finished, jobs.map(job => job.id))
  }

  function sourceName(job: CopyJob) {
    return job.kind === "Board"
      ? boardIfLoaded?.name
      : boardIfLoaded?.lists.find(list => list.id === job.sourceId)?.name
  }

  function destinationName(job: CopyJob) {
    if (job.kind === "Board")
      return workspaces.find(workspace => workspace.id === job.destinationId)?.name ?? "another workspace"
    if (job.destinationId === boardId && boardIfLoaded !== undefined)
      return boardIfLoaded.name
    return boards.find(other => other.id === job.destinationId)?.name ?? "another board"
  }

  const rows = fromHere.map((job): CopyJobRow => ({
    id: job.id,
    kind: job.kind,
    sourceName: sourceName(job),
    destinationName: destinationName(job),
    status: job.status,
    error: job.errors?.[0]?.message ?? "Couldn't finish the copy.",
    openHref: job.kind === "Board" && job.status === "Succeeded" && job.resultId !== null
      ? boardHref(job.destinationId, job.resultId)
      : undefined,
  }))

  const unseen = fromHere.some(job => isFinished(job.status) && !seen.has(job.id))
  let dot: MenuDot | undefined
  if (unseen && !menuShown)
    dot = "finished"
  else if (fromHere.some(job => !isFinished(job.status)))
    dot = "running"

  return {
    rows,
    dot,
    onDismiss,
    markFinishedSeen,
  }
}

type CopyBoardPanelProps = Readonly<{
  boardId: string
  boardName: string
  workspaceId: string
  onDone: () => void
}>

export function CopyBoardPanel({ boardId, boardName, workspaceId, onDone }: CopyBoardPanelProps) {
  const workspaces = useWorkspaces()
  const [chosen, setChosen] = useState<string>()
  const choices: WorkspaceChoice[] = (workspaces.data ?? []).filter(workspace => !workspace.boardOnly)
  const fallback = choices.some(workspace => workspace.id === workspaceId)
    ? workspaceId
    : choices[0]?.id
  const destination = chosen ?? fallback
  const ability = useWorkspaceAbility(destination)
  const access: DestinationAccess = destination === undefined
    ? { state: "denied", reason: "You need a workspace of your own to copy this board into." }
    : destinationAccess(ability.ability, ability.error, "Board")
  const copy = useCopyBoard(boardId, workspaceId)
  if (workspaces.error !== null) {
    return <ApiErrorNotice state={workspaces.error} onRetry={() => void workspaces.refetch()} className="mx-6" />
  }
  if (workspaces.data === undefined) {
    return (
      <div className="flex flex-col gap-form-gap px-6 pt-2">
        <Skeleton className="h-control" />
        <Skeleton className="h-control" />
      </div>
    )
  }

  return (
    <CopyBoardForm
      name={boardName}
      workspaceId={fallback ?? ""}
      workspaces={choices}
      access={access}
      onWorkspaceChange={setChosen}
      {...(workspaces.hasNextPage && {
        onLoadMore: () => void workspaces.fetchNextPage(),
        loadingMore: workspaces.isFetchingNextPage,
      })}
      pending={copy.isPending}
      error={isGone(copy.error)
        ? null
        : copy.error}
      onSubmit={values => copy.mutate({ ...values, sourceName: boardName }, {
        onSuccess: onDone,
        onError: (error) => {
          if (isGone(error))
            onDone()
        },
      })}
      onCancel={onDone}
    />
  )
}
