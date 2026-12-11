"use client"

import type { CommentWriteOutcome } from "@/types/conversation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { COMMENT_COUNTER_FROM, COMMENT_MAX_LENGTH, commentSchema } from "@/lib/board-schemas"

const COUNT = new Intl.NumberFormat("en-US")

export function Composer({ onPost }: Readonly<{ onPost: (text: string) => Promise<CommentWriteOutcome> }>) {
  const form = useForm({
    resolver: zodResolver(commentSchema),
    defaultValues: { text: "" },
  })
  const length = useWatch({ control: form.control, name: "text" }).length
  const error = form.formState.errors.text?.message

  return (
    <form
      noValidate
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        void form.handleSubmit(async ({ text }) => {
          form.setValue("text", "")
          form.setFocus("text")
          if (await onPost(text) === "restore")
            form.setValue("text", text, { shouldDirty: true })
        })(event)
      }}
    >
      <Textarea
        {...form.register("text")}
        aria-label="Comment"
        aria-invalid={error !== undefined}
        placeholder="Write a comment"
        maxLength={COMMENT_MAX_LENGTH}
        rows={2}
        className="min-h-0"
      />
      {error !== undefined && <p role="alert" className="text-meta text-destructive">{error}</p>}
      <div className="flex items-center gap-2">
        <Button type="submit" onMouseDown={event => event.preventDefault()}>Send</Button>
        {length > COMMENT_COUNTER_FROM && (
          <span className="ms-auto text-meta text-muted-foreground tabular-nums">
            {`${COUNT.format(length)} / ${COUNT.format(COMMENT_MAX_LENGTH)}`}
          </span>
        )}
      </div>
    </form>
  )
}
