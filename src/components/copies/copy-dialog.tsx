"use client"

import type { CardCopy, ListCopy } from "@/lib/board-schemas"
import type { Placement } from "@/lib/board/placement"
import type { CopyKeep } from "@/types/api/copy"
import type { MoveList } from "@/types/board"
import type { DestinationAccess, WorkspaceBoardChoices } from "@/types/copies"
import { zodResolver } from "@hookform/resolvers/zod"
import { useId } from "react"
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form"
import { TextField } from "@/components/auth/text-field"
import { cardCount } from "@/components/board/board-list"
import { CardPlacementFields, copySlots } from "@/components/board/card-placement-fields"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger } from "@/components/ui/select"
import { CARD_TITLE_MAX_LENGTH, cardCopySchema, COPY_KEEP_PARTS, listCopySchema, NAME_MAX_LENGTH } from "@/lib/board-schemas"
import { copyFailure } from "@/lib/copies/copy-failure"

const KEEP_LABELS: Record<CopyKeep, string> = {
  labels: "Labels",
  checklists: "Checklists",
  attachments: "Attachments",
}

type CardCopyTarget = Readonly<{
  title: string
  from: Placement
  lists: MoveList[]
}>

type ListCopyTarget = Readonly<{
  name: string
  cardCount: number
  boardId: string
  boardName: string
  otherBoards: WorkspaceBoardChoices[]
  access: DestinationAccess
  onBoardChange: (boardId: string) => void
}>

type FormState = Readonly<{
  pending: boolean
  error: Error | null
}>

type CopyDialogProps = Readonly<FormState & {
  open: boolean
  onOpenChange: (open: boolean) => void
  onClosed: () => void
} & (
  | { kind: "card", target: CardCopyTarget, onSubmit: (copy: CardCopy) => void }
  | { kind: "list", target: ListCopyTarget, onSubmit: (copy: ListCopy) => void }
)>

export function CopyDialog({ open, pending, error, onOpenChange, onClosed, ...form }: CopyDialogProps) {
  const cancel = () => onOpenChange(false)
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
        {form.kind === "card"
          ? (
              <>
                <DialogTitle>{`Copy ${form.target.title}`}</DialogTitle>
                <CardCopyForm target={form.target} pending={pending} error={error} onSubmit={form.onSubmit} onCancel={cancel} />
              </>
            )
          : (
              <>
                <DialogTitle>{`Copy ${form.target.name}`}</DialogTitle>
                <DialogDescription>
                  {`${cardCount(form.target.cardCount)}. A big list can take a while, so the copy runs in the background.`}
                </DialogDescription>
                <ListCopyForm target={form.target} pending={pending} error={error} onSubmit={form.onSubmit} onCancel={cancel} />
              </>
            )}
      </DialogContent>
    </Dialog>
  )
}

type CopyFormProps<Target, Copy> = Readonly<FormState & {
  target: Target
  onSubmit: (copy: Copy) => void
  onCancel: () => void
}>

function serverErrors(failure: ReturnType<typeof copyFailure>) {
  return failure && "field" in failure
    ? {
        [failure.field]: { type: "server", message: failure.message },
      }
    : undefined
}

function noticeOf(failure: ReturnType<typeof copyFailure>) {
  return failure && "notice" in failure
    ? failure.notice
    : undefined
}

function CardCopyForm({ target, pending, error, onSubmit, onCancel }: CopyFormProps<CardCopyTarget, CardCopy>) {
  const failure = copyFailure(error, "Couldn't copy the card.")
  const form = useForm<CardCopy>({
    resolver: zodResolver(cardCopySchema),
    defaultValues: {
      title: `${target.title} copy`,
      listId: target.from.listId,
      index: target.from.index + 1,
      keep: [...COPY_KEEP_PARTS],
    },
    errors: serverErrors(failure),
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
            render={({ field }) => <KeepFields value={field.value} onChange={field.onChange} />}
          />
          <CopyFooter
            notice={noticeOf(failure)}
            pending={pending}
            onCancel={onCancel}
          />
        </FieldGroup>
      </form>
    </FormProvider>
  )
}

function ListCopyForm({ target, pending, error, onSubmit, onCancel }: CopyFormProps<ListCopyTarget, ListCopy>) {
  const failure = copyFailure(error, "Couldn't start the copy.")
  const form = useForm<ListCopy>({
    resolver: zodResolver(listCopySchema),
    defaultValues: {
      name: `${target.name} copy`,
      boardId: target.boardId,
      keep: [...COPY_KEEP_PARTS],
    },
    errors: serverErrors(failure),
  })
  const { access } = target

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
          <TextField name="name" label="Name" autoComplete="off" maxLength={NAME_MAX_LENGTH} />
          <Controller
            control={form.control}
            name="boardId"
            render={({ field, fieldState }) => (
              <BoardField
                target={target}
                value={field.value}
                onChange={(boardId) => {
                  field.onChange(boardId)
                  target.onBoardChange(boardId)
                }}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="keep"
            render={({ field }) => <KeepFields value={field.value} onChange={field.onChange} />}
          />
          <CopyFooter
            notice={noticeOf(failure)}
            refusal={access.state === "denied"
              ? access.reason
              : undefined}
            blocked={access.state === "checking" || access.state === "denied"}
            pending={pending}
            onCancel={onCancel}
          />
        </FieldGroup>
      </form>
    </FormProvider>
  )
}

type BoardFieldProps = Readonly<{
  target: ListCopyTarget
  value: string
  onChange: (boardId: string) => void
  error: string | undefined
}>

function BoardField({ target, value, onChange, error }: BoardFieldProps) {
  const fieldId = useId()
  const groups = target.otherBoards
    .map(group => ({
      ...group,
      boards: group.boards.filter(board => board.id !== target.boardId),
    }))
    .filter(group => group.boards.length > 0)
  const thisBoard = `${target.boardName} (this board)`
  const items = [
    { value: target.boardId, label: thisBoard },
    ...groups.flatMap(group => group.boards.map(board => ({ value: board.id, label: board.name }))),
  ]

  return (
    <Field data-invalid={error !== undefined || undefined}>
      <FieldLabel htmlFor={fieldId}>Board</FieldLabel>
      <Select items={items} value={value} onValueChange={next => next !== null && onChange(next)}>
        <SelectTrigger id={fieldId} aria-invalid={error !== undefined || undefined} />
        <SelectContent>
          <SelectItem value={target.boardId}>{thisBoard}</SelectItem>
          {groups.map(group => (
            <SelectGroup key={group.workspaceId}>
              <SelectSeparator />
              <SelectLabel>{group.workspaceName}</SelectLabel>
              {group.boards.map(board => <SelectItem key={board.id} value={board.id}>{board.name}</SelectItem>)}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
      <FieldError>{error}</FieldError>
    </Field>
  )
}

function KeepFields({ value, onChange }: Readonly<{ value: CopyKeep[], onChange: (keep: CopyKeep[]) => void }>) {
  return (
    <FieldSet>
      <FieldLegend variant="label">Keep</FieldLegend>
      {COPY_KEEP_PARTS.map(part => (
        <FieldLabel key={part}>
          <Field orientation="horizontal">
            <Checkbox
              checked={value.includes(part)}
              onCheckedChange={checked => onChange(checked
                ? COPY_KEEP_PARTS.filter(kept => kept === part || value.includes(kept))
                : value.filter(kept => kept !== part))}
            />
            {KEEP_LABELS[part]}
          </Field>
        </FieldLabel>
      ))}
    </FieldSet>
  )
}

type CopyFooterProps = Readonly<{
  notice: string | undefined
  refusal?: string
  blocked?: boolean
  pending: boolean
  onCancel: () => void
}>

function CopyFooter({ notice, refusal, blocked = false, pending, onCancel }: CopyFooterProps) {
  return (
    <>
      {refusal !== undefined && <p className="text-body text-muted-foreground">{refusal}</p>}
      {notice !== undefined && <p role="alert" className="text-body text-destructive">{notice}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={pending} onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={pending || blocked}>
          {pending
            ? "Copying…"
            : "Copy"}
        </Button>
      </div>
    </>
  )
}
