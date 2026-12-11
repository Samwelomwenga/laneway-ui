"use client"

import { useCallback, useId, useRef, useState } from "react"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { boardNameSchema, NAME_MAX_LENGTH } from "@/lib/board-schemas"

function focusAndSelect(input: HTMLInputElement | null) {
  input?.focus()
  input?.select()
}

export function BoardTitle({ name, onRename }: Readonly<{ name: string, onRename?: (name: string) => void }>) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(name)
  const [error, setError] = useState<string>()
  const errorId = useId()
  const refocusRef = useRef(false)
  const buttonRef = useCallback((button: HTMLButtonElement | null) => {
    if (button && refocusRef.current) {
      refocusRef.current = false
      button.focus()
    }
  }, [])

  if (!onRename)
    return <h1 className="min-w-0 flex-1 truncate text-title">{name}</h1>

  function close(returnFocus: boolean) {
    refocusRef.current = returnFocus
    setEditing(false)
    setError(undefined)
  }

  if (editing) {
    return (
      <form
        noValidate
        className="relative min-w-0 flex-1"
        onSubmit={(event) => {
          event.preventDefault()
          const parsed = boardNameSchema.safeParse(draft)
          if (!parsed.success) {
            setError(parsed.error.issues[0]?.message)
            return
          }
          if (parsed.data !== name)
            onRename(parsed.data)
          close(true)
        }}
      >
        <Input
          ref={focusAndSelect}
          aria-label="Board name"
          aria-invalid={error !== undefined || undefined}
          aria-describedby={error === undefined
            ? undefined
            : errorId}
          value={draft}
          maxLength={NAME_MAX_LENGTH}
          className="text-title"
          onChange={event => setDraft(event.target.value)}
          onBlur={() => close(false)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault()
              close(true)
            }
          }}
        />
        {error !== undefined && (
          <FieldError id={errorId} className="absolute start-0 top-full mt-1 rounded-control bg-popover px-2 py-1 shadow-popover">{error}</FieldError>
        )}
      </form>
    )
  }

  return (
    <div className="min-w-0 flex-1">
      <h1 className="sr-only">{name}</h1>
      <button
        ref={buttonRef}
        type="button"
        aria-label={`${name}, rename the board`}
        className="max-w-full truncate rounded-control px-1 text-start text-title outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => {
          setDraft(name)
          setEditing(true)
        }}
      >
        {name}
      </button>
    </div>
  )
}
