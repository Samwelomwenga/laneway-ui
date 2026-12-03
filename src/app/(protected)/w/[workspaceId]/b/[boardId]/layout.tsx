import { Suspense } from "react"
import { BoardRoute, BoardSkeleton } from "@/app/(protected)/w/[workspaceId]/b/[boardId]/board-route"

export default function BoardLayout({ children }: LayoutProps<"/w/[workspaceId]/b/[boardId]">) {
  return (
    <>
      <Suspense fallback={<BoardSkeleton />}>
        <BoardRoute />
      </Suspense>
      {children}
    </>
  )
}
