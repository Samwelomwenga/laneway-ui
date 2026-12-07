"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Cancel01Icon } from "@hugeicons/core-free-icons"
import { useEffect, useId } from "react"
import { useController, useForm } from "react-hook-form"
import { z } from "zod"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"

export function InlineComposer({
  label,
  placeholder,
  submitLabel,
  schema,
  maxLength,
  onSubmit,
  onCancel,
}: Readonly<{
  label: string
  placeholder: string
  submitLabel: string
  schema: z.ZodType<string, string>
  maxLength: number
  onSubmit: (text: string) => void
  onCancel: () => void
}>) {
  const errorId = useId()
  const form = useForm({
    resolver: zodResolver(z.object({ text: schema })),
    defaultValues: { text: "" },
  })
  const { setFocus } = form
  const { field, fieldState } = useController({ control: form.control, name: "text" })
  const error = fieldState.error?.message

  useEffect(() => {
    setFocus("text")
  }, [setFocus])

  const submit = form.handleSubmit(({ text }) => {
    onSubmit(text)
    form.reset()
    setFocus("text")
  })

  return (
    <form
      noValidate
      className="flex flex-col gap-card-gap"
      onSubmit={event => void submit(event)}
    >
      <textarea
        {...field}
        aria-label={label}
        aria-invalid={error !== undefined || undefined}
        aria-describedby={error === undefined
          ? undefined
          : errorId}
        placeholder={placeholder}
        maxLength={maxLength}
        rows={2}
        onKeyDown={(event) => {
          switch (event.key) {
            case "Enter":
              if (event.shiftKey || event.nativeEvent.isComposing) {
                return
              }
              event.preventDefault()
              void submit()
              return
            case "Escape":
              event.preventDefault()
              onCancel()
          }
        }}
        className="field-sizing-content min-h-16 w-full resize-none rounded-card bg-card p-(--card-pad) text-card-title text-card-foreground shadow-card outline-none placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-invalid:outline-2 aria-invalid:-outline-offset-2 aria-invalid:outline-destructive"
      />
      {error !== undefined && (
        <FieldError id={errorId}>{error}</FieldError>
      )}
      <div className="flex items-center gap-1.5">
        <Button type="submit">{submitLabel}</Button>
        <Button type="button" variant="ghost" size="icon" onClick={onCancel}>
          <Icon icon={Cancel01Icon} />
          <span className="sr-only">Cancel</span>
        </Button>
      </div>
    </form>
  )
}
