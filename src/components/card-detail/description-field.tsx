"use client"

import type { DescriptionState } from "@/types/board"
import { useId, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { CARD_DESCRIPTION_MAX_LENGTH } from "@/lib/board-schemas"

function focusOnMount(field: HTMLTextAreaElement | null) {
  field?.focus()
}

export function DescriptionField({
  description,
  onChange,
}: Readonly<{
  description: DescriptionState
  onChange?: (description: string) => void
}>) {
  const headingId = useId()
  const [draft, setDraft] = useState<string>()
  const returnFocusRef = useRef(false)

  if (description.status === "loaded" && description.text === "" && !onChange)
    return null

  function close() {
    returnFocusRef.current = true
    setDraft(undefined)
  }

  function save(saved: string) {
    if (draft !== undefined && draft !== saved)
      onChange?.(draft)
    close()
  }

  function focusEditButton(button: HTMLButtonElement | null) {
    if (button && returnFocusRef.current) {
      returnFocusRef.current = false
      button.focus()
    }
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-field-gap">
      <h3 id={headingId} className="text-heading">Description</h3>
      {description.status === "loading" && <Skeleton className="h-16 w-full" />}
      {description.status === "failed" && (
        <p role="alert" className="text-meta text-destructive">
          Couldn't load the description.
          {" "}
          <Button variant="link" size="inline" onClick={description.retry}>Try again</Button>
        </p>
      )}
      {description.status === "loaded" && draft !== undefined && (
        <form
          className="flex flex-col gap-field-gap"
          onSubmit={(event) => {
            event.preventDefault()
            save(description.text)
          }}
        >
          <Textarea
            ref={focusOnMount}
            aria-labelledby={headingId}
            value={draft}
            maxLength={CARD_DESCRIPTION_MAX_LENGTH}
            placeholder="Add more detail"
            onChange={event => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault()
                close()
              }
              else if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                event.preventDefault()
                save(description.text)
              }
            }}
            className="min-h-24"
          />
          <div className="flex items-center gap-1.5">
            <Button type="submit">Save</Button>
            <Button type="button" variant="ghost" onClick={close}>Cancel</Button>
          </div>
        </form>
      )}
      {description.status === "loaded" && draft === undefined && (
        <>
          {description.text !== "" && <p className="text-body wrap-break-word whitespace-pre-wrap">{description.text}</p>}
          {onChange && (
            <Button ref={focusEditButton} variant="secondary" className="self-start" onClick={() => setDraft(description.text)}>
              {description.text === ""
                ? "Add a description"
                : "Edit description"}
            </Button>
          )}
        </>
      )}
    </section>
  )
}
