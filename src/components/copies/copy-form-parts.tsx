import type { copyFailure } from "@/lib/copies/copy-failure"
import type { BoardCopyKeep } from "@/types/api/copy"
import type { DestinationAccess } from "@/types/copies"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"

const KEEP_LABELS: Record<BoardCopyKeep, string> = {
  cards: "Cards",
  labels: "Labels",
  checklists: "Checklists",
  attachments: "Attachments",
}

type Failure = ReturnType<typeof copyFailure>

export function serverErrors(failure: Failure) {
  return failure && "field" in failure
    ? {
        [failure.field]: { type: "server", message: failure.message },
      }
    : undefined
}

export function noticeOf(failure: Failure) {
  return failure && "notice" in failure
    ? failure.notice
    : undefined
}

type KeepFieldsProps<Part extends BoardCopyKeep> = Readonly<{
  parts: readonly Part[]
  value: Part[]
  onChange: (keep: Part[]) => void
  disabled?: (part: Part) => boolean
}>

export function KeepFields<Part extends BoardCopyKeep>({ parts, value, onChange, disabled = () => false }: KeepFieldsProps<Part>) {
  return (
    <FieldSet>
      <FieldLegend variant="label">Keep</FieldLegend>
      {parts.map(part => (
        <FieldLabel key={part}>
          <Field orientation="horizontal" data-disabled={disabled(part) || undefined}>
            <Checkbox
              checked={value.includes(part) && !disabled(part)}
              disabled={disabled(part)}
              onCheckedChange={checked => onChange(checked
                ? parts.filter(kept => kept === part || value.includes(kept))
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
  access?: DestinationAccess
  pending: boolean
  onCancel: () => void
}>

export function CopyFooter({ notice, access = { state: "allowed" }, pending, onCancel }: CopyFooterProps) {
  const blocked = access.state === "checking" || access.state === "denied"
  return (
    <>
      {access.state === "denied" && access.reason !== undefined && <p className="text-body text-muted-foreground">{access.reason}</p>}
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
