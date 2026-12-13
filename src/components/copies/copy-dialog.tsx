"use client"

import type { CardCopy } from "@/lib/board-schemas"
import type { Placement } from "@/lib/board/placement"
import type { CopyKeep } from "@/types/api/copy"
import type { MoveList } from "@/types/board"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form"
import { TextField } from "@/components/auth/text-field"
import { CardPlacementFields, copySlots } from "@/components/board/card-placement-fields"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { CARD_TITLE_MAX_LENGTH, cardCopySchema, COPY_KEEP_PARTS } from "@/lib/board-schemas"
import { copyFailure } from "@/lib/copies/copy-failure"

const KEEP_LABELS: Record<CopyKeep, string> = {
  labels: "Labels",
  checklists: "Checklists",
  attachments: "Attachments",
}

type CardCopyTarget = Readonly<{
  kind: "card"
  title: string
  from: Placement
  lists: MoveList[]
}>

type CopyDialogProps = Readonly<{
  open: boolean
  target: CardCopyTarget
  pending: boolean
  error: Error | null
  onSubmit: (copy: CardCopy) => void
  onOpenChange: (open: boolean) => void
  onClosed: () => void
}>

export function CopyDialog({ open, target, pending, error, onSubmit, onOpenChange, onClosed }: CopyDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next || !pending)
          onOpenChange(next)
      }}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen)
          onClosed()
      }}
    >
      <DialogContent closeClassName={pending ? "invisible" : undefined}>
        <DialogTitle>{`Copy ${target.title}`}</DialogTitle>
        <CardCopyForm
          target={target}
          pending={pending}
          error={error}
          onSubmit={onSubmit}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}

type CardCopyFormProps = Readonly<{
  target: CardCopyTarget
  pending: boolean
  error: Error | null
  onSubmit: (copy: CardCopy) => void
  onCancel: () => void
}>

function CardCopyForm({ target, pending, error, onSubmit, onCancel }: CardCopyFormProps) {
  const failure = copyFailure(error, "Couldn't copy the card.")
  const form = useForm<CardCopy>({
    resolver: zodResolver(cardCopySchema),
    defaultValues: {
      title: `${target.title} copy`,
      listId: target.from.listId,
      index: target.from.index + 1,
      keep: [...COPY_KEEP_PARTS],
    },
    errors: failure && "field" in failure
      ? {
          [failure.field]: { type: "server", message: failure.message },
        }
      : undefined,
  })
  const [listId, index] = useWatch({
    control: form.control,
    name: ["listId", "index"],
  })

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="mt-section-gap"
        onSubmit={(event) => {
          void form.handleSubmit(onSubmit)(event)
        }}
      >
        <FieldGroup>
          <TextField name="title" label="Title" autoComplete="off" maxLength={CARD_TITLE_MAX_LENGTH} />
          <CardPlacementFields
            lists={target.lists}
            value={{ listId, index }}
            onChange={(to) => {
              form.setValue("listId", to.listId)
              form.setValue("index", to.index)
            }}
            slotsIn={copySlots(target.from, target.lists)}
            listError={form.formState.errors.listId?.message}
          />
          <Controller
            control={form.control}
            name="keep"
            render={({ field }) => (
              <FieldSet>
                <FieldLegend variant="label">Keep</FieldLegend>
                {COPY_KEEP_PARTS.map(part => (
                  <FieldLabel key={part}>
                    <Field orientation="horizontal">
                      <Checkbox
                        checked={field.value.includes(part)}
                        onCheckedChange={checked => field.onChange(checked
                          ? COPY_KEEP_PARTS.filter(kept => kept === part || field.value.includes(kept))
                          : field.value.filter(kept => kept !== part))}
                      />
                      {KEEP_LABELS[part]}
                    </Field>
                  </FieldLabel>
                ))}
              </FieldSet>
            )}
          />
          {failure && "notice" in failure && (
            <p role="alert" className="text-body text-destructive">{failure.notice}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={pending} onClick={onCancel}>Cancel</Button>
            <Button type="submit" disabled={pending}>
              {pending
                ? "Copying…"
                : "Copy"}
            </Button>
          </div>
        </FieldGroup>
      </form>
    </FormProvider>
  )
}
