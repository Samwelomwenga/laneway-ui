"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useRef, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NAME_MAX_LENGTH, renameBoardSchema } from "@/lib/board-schemas"

function focusAndSelect(input: HTMLInputElement | null) {
  input?.focus()
  input?.select()
}

export function BoardTitle({ name, onRename }: Readonly<{ name: string, onRename?: (name: string) => void }>) {
  const [editing, setEditing] = useState(false)
  const refocusRef = useRef(false)
  const form = useForm({
    resolver: zodResolver(renameBoardSchema),
    values: { name },
  })

  if (!onRename)
    return <h1 className="min-w-0 flex-1 truncate text-title">{name}</h1>

  function close(returnFocus: boolean) {
    refocusRef.current = returnFocus
    setEditing(false)
    form.reset()
  }

  function refocusButton(button: HTMLButtonElement | null) {
    if (button && refocusRef.current) {
      refocusRef.current = false
      button.focus()
    }
  }

  if (editing) {
    return (
      <form
        noValidate
        className="relative min-w-0 flex-1"
        onSubmit={(event) => {
          void form.handleSubmit((values) => {
            if (values.name !== name)
              onRename(values.name)
            close(true)
          })(event)
        }}
      >
        <Controller
          control={form.control}
          name="name"
          render={({ field, fieldState }) => (
            <>
              <Input
                {...field}
                ref={focusAndSelect}
                aria-label="Board name"
                aria-invalid={fieldState.invalid || undefined}
                aria-describedby={fieldState.invalid
                  ? "board-name-error"
                  : undefined}
                maxLength={NAME_MAX_LENGTH}
                className="text-title"
                onBlur={() => close(false)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault()
                    close(true)
                  }
                }}
              />
              {fieldState.error && (
                <FieldError id="board-name-error" className="absolute start-0 top-full mt-1 rounded-control bg-popover px-2 py-1 shadow-popover">{fieldState.error.message}</FieldError>
              )}
            </>
          )}
        />
      </form>
    )
  }

  return (
    <div className="min-w-0 flex-1">
      <h1 className="sr-only">{name}</h1>
      <button
        ref={refocusButton}
        type="button"
        aria-label={`${name}, rename the board`}
        className="max-w-full truncate rounded-control px-1 text-start text-title outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => setEditing(true)}
      >
        {name}
      </button>
    </div>
  )
}
