"use client"

import type { BoardSettings } from "@/types/api/board"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm, useFormState } from "react-hook-form"
import { Icon } from "@/components/icon"
import { BOARD_ADDING_MEMBERS, BOARD_COMMENTING, BOARD_VISIBILITY } from "@/components/side-panel/views/board-settings-labels"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select"
import { VISIBILITY_ICON } from "@/components/visibility-icon"
import { useUnsaved } from "@/hooks/use-unsaved"
import { boardSettingsSchema } from "@/lib/board-schemas"

type SettingsViewProps = Readonly<{
  settings: BoardSettings
  access: { kind: "edit", onSave: (settings: BoardSettings) => void } | { kind: "read", refusal: string | undefined }
  saving?: boolean
  error?: string
}>

const VISIBILITIES = Object.keys(BOARD_VISIBILITY) as (keyof typeof BOARD_VISIBILITY)[]

function toItems<Value extends string>(labels: Record<Value, string>) {
  return (Object.entries(labels) as [Value, string][]).map(([value, label]) => ({ value, label }))
}

const COMMENTING_ITEMS = toItems(BOARD_COMMENTING)

const ADDING_ITEMS = toItems(BOARD_ADDING_MEMBERS)

export function SettingsView({ settings, access, saving = false, error }: SettingsViewProps) {
  const disabled = access.kind === "read"
  const form = useForm({
    resolver: zodResolver(boardSettingsSchema),
    values: settings,
    resetOptions: { keepDirtyValues: true },
  })
  const { isDirty } = useFormState({ control: form.control })
  useUnsaved(isDirty && !disabled
    ? "Change the board settings"
    : null)

  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col gap-section-gap overflow-y-auto px-6 pt-2 pb-6"
      onSubmit={(event) => {
        void form.handleSubmit((values) => {
          if (access.kind === "edit")
            access.onSave(values)
        })(event)
      }}
    >
      {access.kind === "read" && access.refusal !== undefined && <p className="text-body text-muted-foreground">{access.refusal}</p>}
      <FieldSet disabled={disabled || saving}>
        <FieldGroup>
          <Controller
            control={form.control}
            name="visibility"
            render={({ field }) => (
              <FieldSet>
                <FieldLegend variant="label">Who can see the board</FieldLegend>
                <RadioGroup value={field.value} onValueChange={field.onChange} disabled={disabled}>
                  {VISIBILITIES.map(visibility => (
                    <FieldLabel key={visibility} htmlFor={`board-visibility-${visibility}`}>
                      <Field orientation="horizontal">
                        <RadioGroupItem id={`board-visibility-${visibility}`} value={visibility} />
                        <FieldContent>
                          <span className="flex items-center gap-1.5">
                            <Icon icon={VISIBILITY_ICON[visibility]} size="meta" />
                            {visibility}
                          </span>
                          <FieldDescription>{BOARD_VISIBILITY[visibility]}</FieldDescription>
                        </FieldContent>
                      </Field>
                    </FieldLabel>
                  ))}
                </RadioGroup>
              </FieldSet>
            )}
          />
          <Controller
            control={form.control}
            name="commenting"
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="board-commenting">Who can comment</FieldLabel>
                <Select items={COMMENTING_ITEMS} value={field.value} disabled={disabled} onValueChange={value => value !== null && field.onChange(value)}>
                  <SelectTrigger id="board-commenting" />
                  <SelectContent>
                    {COMMENTING_ITEMS.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <FieldDescription>Who can post comments on the board's cards.</FieldDescription>
              </Field>
            )}
          />
          <Controller
            control={form.control}
            name="addingMembers"
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="board-adding-members">Who can add members</FieldLabel>
                <Select items={ADDING_ITEMS} value={field.value} disabled={disabled} onValueChange={value => value !== null && field.onChange(value)}>
                  <SelectTrigger id="board-adding-members" />
                  <SelectContent>
                    {ADDING_ITEMS.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <FieldDescription>Who can add people to the board and invite them by email.</FieldDescription>
              </Field>
            )}
          />
          <Controller
            control={form.control}
            name="selfJoin"
            render={({ field }) => (
              <Field orientation="horizontal">
                <Checkbox id="board-self-join" checked={field.value} disabled={disabled} onCheckedChange={field.onChange} />
                <FieldContent>
                  <FieldLabel htmlFor="board-self-join">Workspace members can join on their own</FieldLabel>
                  <FieldDescription>They get a Join board button in the header.</FieldDescription>
                </FieldContent>
              </Field>
            )}
          />
        </FieldGroup>
      </FieldSet>
      {error !== undefined && <FieldError>{error}</FieldError>}
      {!disabled && (
        <div>
          <Button type="submit" disabled={!isDirty || saving}>
            {saving
              ? "Saving…"
              : "Save"}
          </Button>
        </div>
      )}
    </form>
  )
}
