import type { LinkDraft } from "@/types/attachments"
import { zodResolver } from "@hookform/resolvers/zod"
import { useId } from "react"
import { useForm } from "react-hook-form"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { ATTACHMENT_NAME_MAX_LENGTH, LINK_URL_MAX_LENGTH, linkSchema } from "@/lib/board-schemas"

export function LinkForm({ draft, onSubmit, onCancel }: Readonly<{
  draft: LinkDraft
  onSubmit: (link: LinkDraft) => void
  onCancel: () => void
}>) {
  const urlErrorId = useId()
  const nameErrorId = useId()
  const form = useForm({
    resolver: zodResolver(linkSchema),
    defaultValues: draft,
  })
  const urlError = form.formState.errors.url?.message
  const nameError = form.formState.errors.name?.message
  const submit = form.handleSubmit(onSubmit)
  const { ref: urlRef, ...urlField } = form.register("url")
  const cancelOnEscape = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault()
      onCancel()
    }
  }

  return (
    <form
      noValidate
      aria-label="Add a link"
      className="flex flex-col gap-2"
      onSubmit={event => void submit(event)}
    >
      <Input
        {...urlField}
        ref={(element) => {
          urlRef(element)
          element?.focus()
        }}
        type="url"
        aria-label="Link"
        onKeyDown={cancelOnEscape}
        placeholder="https://"
        maxLength={LINK_URL_MAX_LENGTH}
        aria-invalid={urlError !== undefined || undefined}
        aria-describedby={urlError === undefined
          ? undefined
          : urlErrorId}
      />
      {urlError !== undefined && <FieldError id={urlErrorId}>{urlError}</FieldError>}
      <Input
        {...form.register("name")}
        aria-label="Name (optional)"
        onKeyDown={cancelOnEscape}
        placeholder="Name (optional)"
        maxLength={ATTACHMENT_NAME_MAX_LENGTH}
        aria-invalid={nameError !== undefined || undefined}
        aria-describedby={nameError === undefined
          ? undefined
          : nameErrorId}
      />
      {nameError !== undefined && <FieldError id={nameErrorId}>{nameError}</FieldError>}
      <div className="flex gap-2">
        <Button type="submit">Attach link</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}
