import { Suspense } from "react"
import { BoardRoute, BoardSkeleton } from "@/app/(protected)/w/[workspaceId]/b/[boardId]/board-route"
import { CardHistoryProvider } from "@/app/(protected)/w/[workspaceId]/b/[boardId]/card-history"

export default function BoardLayout({ children }: LayoutProps<"/w/[workspaceId]/b/[boardId]">) {
  return (
    <CardHistoryProvider>
      <Suspense fallback={<BoardSkeleton />}>
        <BoardRoute />
      </Suspense>
      {children}
    </CardHistoryProvider>
  )
}
