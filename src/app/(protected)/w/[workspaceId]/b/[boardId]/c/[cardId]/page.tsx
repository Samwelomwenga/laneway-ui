import { Suspense } from "react"
import { CardRoute } from "@/app/(protected)/w/[workspaceId]/b/[boardId]/c/[cardId]/card-route"

export default function CardPage() {
  return (
    <Suspense>
      <CardRoute />
    </Suspense>
  )
}
