"use client"

import { useParams } from "next/navigation"
import { useEffect } from "react"
import { CreateBoardDialog } from "@/components/create/create-board-dialog"
import { CreateWorkspaceDialog } from "@/components/create/create-workspace-dialog"
import { useCreateParam } from "@/hooks/use-create-param"
import { useLastWorkspace } from "@/hooks/use-last-workspace"
import { useWorkspaces } from "@/hooks/use-workspaces"

export function CreateDialogs() {
  const params = useParams<{ workspaceId?: string }>()
  const lastWorkspace = useLastWorkspace()
  const workspaceId = params.workspaceId ?? lastWorkspace ?? undefined
  const workspaces = useWorkspaces()
  const { create, close } = useCreateParam()
  const current = workspaces.data?.find(workspace => workspace.id === workspaceId)
  const settled = !workspaces.isPending
  const boardRefused = create === "board" && settled && (workspaceId === undefined || current?.boardOnly === true)

  useEffect(() => {
    if (boardRefused) {
      close()
    }
  }, [boardRefused, close])

  return (
    <>
      <CreateWorkspaceDialog open={create === "workspace"} onClose={close} />
      {workspaceId !== undefined && (
        <CreateBoardDialog
          key={workspaceId}
          workspaceId={workspaceId}
          open={create === "board" && settled && !boardRefused}
          onClose={close}
        />
      )}
    </>
  )
}
