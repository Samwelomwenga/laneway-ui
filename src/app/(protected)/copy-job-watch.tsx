"use client"

import type { CopyJob } from "@/types/api/copy"
import { useQueryClient } from "@tanstack/react-query"
import { useParams, useRouter } from "next/navigation"
import { toastManager } from "@/components/ui/toast"
import { boardWorkspace } from "@/hooks/use-boards"
import { useCopyJobs } from "@/hooks/use-copies"
import { boardHref } from "@/lib/routes"

function showList(listId: string) {
  const list = document.querySelector<HTMLElement>(`[data-slot=kanban-column][data-value="${CSS.escape(listId)}"]`)
  list?.scrollIntoView({ block: "nearest", inline: "start" })
  list?.querySelector<HTMLElement>("header button")?.focus({ preventScroll: true })
}

function actionToast(title: string, label: string, run: () => void) {
  const id = toastManager.add({
    title,
    actionProps: {
      children: label,
      onClick: () => {
        toastManager.close(id)
        run()
      },
    },
  })
}

export function CopyJobWatch() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { boardId } = useParams<{ boardId?: string }>()

  function openBoard(destinationId: string) {
    boardWorkspace(queryClient, destinationId).then(
      workspaceId => router.push(boardHref(workspaceId, destinationId)),
      () => toastManager.add({ title: "Couldn't open the board.", type: "error" }),
    )
  }

  function announce(job: CopyJob) {
    if (job.status === "Failed") {
      toastManager.add({
        title: job.errors?.[0]?.message ?? "Couldn't finish the copy.",
        type: "error",
      })
      return
    }
    const resultId = job.resultId
    if (resultId === null)
      return
    if (job.kind === "Board") {
      actionToast("Board copied", "Open board", () => router.push(boardHref(job.destinationId, resultId)))
      return
    }
    if (boardId === job.destinationId)
      actionToast("List copied", "Show list", () => showList(resultId))
    else
      actionToast("List copied", "Open board", () => openBoard(job.destinationId))
  }

  useCopyJobs(announce)
  return null
}
