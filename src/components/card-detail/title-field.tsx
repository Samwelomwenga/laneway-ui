"use client"

import { useId, useRef, useState } from "react"
import { FieldError } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { CARD_TITLE_MAX_LENGTH, cardTitleSchema } from "@/lib/board-schemas"

export function TitleField({ title, onRename }: Readonly<{ title: string, onRename: (title: string) => void }>) {
  const [draft, setDraft] = useState(title)
  const [draftOf, setDraftOf] = useState(title)
  const [error, setError] = useState<string>()
  const errorId = useId()
  const cancelledRef = useRef(false)

  if (title !== draftOf) {
    setDraftOf(title)
    setDraft(title)
    setError(undefined)
  }

  function revert() {
    setDraft(title)
    setError(undefined)
  }

  function commitOnBlur() {
    const parsed = cardTitleSchema.safeParse(draft)
    if (cancelledRef.current || !parsed.success) {
      cancelledRef.current = false
      revert()
      return
    }
    setError(undefined)
    setDraft(parsed.data)
    if (parsed.data !== title)
      onRename(parsed.data)
  }

  return (
    <div className="flex w-full flex-col gap-1">
      <Textarea
        aria-label="Card title"
        aria-invalid={error !== undefined || undefined}
        aria-describedby={error === undefined
          ? undefined
          : errorId}
        value={draft}
        maxLength={CARD_TITLE_MAX_LENGTH}
        rows={1}
        onChange={event => setDraft(event.target.value)}
        onBlur={commitOnBlur}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault()
            const parsed = cardTitleSchema.safeParse(draft)
            if (parsed.success)
              event.currentTarget.blur()
            else
              setError(parsed.error.issues[0]?.message)
          }
          else if (event.key === "Escape") {
            event.preventDefault()
            cancelledRef.current = true
            event.currentTarget.blur()
          }
        }}
        className="-mx-1.5 min-h-0 resize-none border-transparent bg-transparent px-1.5 py-0.5 text-title hover:bg-secondary focus-visible:bg-card"
      />
      {error !== undefined && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  )
}
