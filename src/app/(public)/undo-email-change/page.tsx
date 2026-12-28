import { Suspense } from "react"
import { UndoEmailChange } from "@/app/(public)/undo-email-change/undo-email-change"
import { UnreadUndoLink } from "@/app/(public)/undo-email-change/undo-outcomes"

export default function UndoEmailChangePage({ searchParams }: Readonly<PageProps<"/undo-email-change">>) {
  return (
    <Suspense fallback={<UnreadUndoLink />}>
      <RenderedPerRequest searchParams={searchParams} />
    </Suspense>
  )
}

/** Next renders `useSearchParams` in the browser only, unless something else makes the page render per request. */
async function RenderedPerRequest({ searchParams }: Readonly<Pick<PageProps<"/undo-email-change">, "searchParams">>) {
  await searchParams
  return <UndoEmailChange />
}
