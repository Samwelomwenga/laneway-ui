"use client"

import type { LabelColor } from "@/lib/label-colors"
import type { BoardLabel, LabelEdits } from "@/types/board"
import { zodResolver } from "@hookform/resolvers/zod"
import { useId, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { LabelSwatch } from "@/components/card-detail/label-picker"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select"
import { LABEL_NAME_MAX_LENGTH, labelSchema } from "@/lib/board-schemas"
import { LABEL_COLOR_KEYS, LABEL_COLOR_NAMES, labelName } from "@/lib/label-colors"

const COLOR_ITEMS = [
  { value: "none", label: "No color" },
  ...LABEL_COLOR_KEYS.map(color => ({ value: color, label: LABEL_COLOR_NAMES[color] })),
]

export function LabelEditor({ labels, onCreate, onRename, onDelete }: Readonly<LabelEdits & { labels: BoardLabel[] }>) {
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="ghost" />}>Edit labels</PopoverTrigger>
      <PopoverContent align="end" className="flex w-80 flex-col gap-form-gap">
        <PopoverTitle>Board labels</PopoverTitle>
        {labels.length > 0 && (
          <ul className="flex flex-col gap-field-gap">
            {labels.map(label => (
              <LabelRow
                key={`${label.id}:${label.name ?? ""}`}
                label={label}
                onRename={onRename}
                onDelete={onDelete}
              />
            ))}
          </ul>
        )}
        <NewLabelForm onCreate={onCreate} />
      </PopoverContent>
    </Popover>
  )
}

function LabelRow({ label, onRename, onDelete }: Readonly<Pick<LabelEdits, "onRename" | "onDelete"> & { label: BoardLabel }>) {
  const [draft, setDraft] = useState(label.name ?? "")
  const [error, setError] = useState<string>()
  const errorId = useId()
  const name = labelName(label)

  async function commit() {
    const parsed = labelSchema.safeParse({ name: draft, color: label.color ?? "none" })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message)
      return
    }
    if (parsed.data.name === (label.name ?? ""))
      return
    const result = await onRename(label.id, parsed.data.name)
    setError(result.status === "refused"
      ? result.message
      : undefined)
  }

  return (
    <li className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <LabelSwatch label={label} />
        <Input
          aria-label={`Name of the label ${name}`}
          aria-invalid={error !== undefined || undefined}
          aria-describedby={error === undefined
            ? undefined
            : errorId}
          value={draft}
          maxLength={LABEL_NAME_MAX_LENGTH}
          placeholder={label.color && LABEL_COLOR_NAMES[label.color]}
          onChange={event => setDraft(event.target.value)}
          onBlur={() => void commit()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault()
              event.currentTarget.blur()
            }
          }}
        />
        <Button variant="ghost" aria-label={`Delete the label ${name}`} onClick={() => onDelete(label.id)}>
          Delete
        </Button>
      </div>
      {error !== undefined && <FieldError id={errorId}>{error}</FieldError>}
    </li>
  )
}

function NewLabelForm({ onCreate }: Readonly<Pick<LabelEdits, "onCreate">>) {
  const nameId = useId()
  const colorId = useId()
  const nameErrorId = useId()
  const colorErrorId = useId()
  const form = useForm({
    resolver: zodResolver(labelSchema),
    defaultValues: { name: "", color: "none" as LabelColor | "none" },
  })
  const nameError = form.formState.errors.name?.message
  const colorError = form.formState.errors.color?.message

  const submit = form.handleSubmit(async ({ name, color }) => {
    const result = await onCreate({
      name,
      color: color === "none"
        ? undefined
        : color,
    })
    if (result.status === "saved")
      form.reset()
    else if (result.status === "refused")
      form.setError(result.field, { message: result.message })
  })

  return (
    <form noValidate className="flex flex-col gap-field-gap" onSubmit={event => void submit(event)}>
      <h3 className="text-heading">New label</h3>
      <Field>
        <FieldLabel htmlFor={nameId}>Name</FieldLabel>
        <Input
          id={nameId}
          maxLength={LABEL_NAME_MAX_LENGTH}
          aria-invalid={nameError !== undefined || undefined}
          aria-describedby={nameError === undefined
            ? undefined
            : nameErrorId}
          {...form.register("name")}
        />
        {nameError !== undefined && <FieldError id={nameErrorId}>{nameError}</FieldError>}
      </Field>
      <Field>
        <FieldLabel htmlFor={colorId}>Color</FieldLabel>
        <Controller
          control={form.control}
          name="color"
          render={({ field }) => (
            <Select items={COLOR_ITEMS} value={field.value} onValueChange={next => next !== null && field.onChange(next)}>
              <SelectTrigger
                id={colorId}
                aria-invalid={colorError !== undefined || undefined}
                aria-describedby={colorError === undefined
                  ? undefined
                  : colorErrorId}
              />
              <SelectContent>
                {COLOR_ITEMS.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        />
        {colorError !== undefined && <FieldError id={colorErrorId}>{colorError}</FieldError>}
      </Field>
      <Button type="submit" className="self-end" disabled={form.formState.isSubmitting}>Create label</Button>
    </form>
  )
}
