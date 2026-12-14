"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { Controller, useForm, useFormState } from "react-hook-form"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { deleteWorkspaceSchema } from "@/lib/board-schemas"

type RemainingBoard = {
  id: string
  name: string
  href: string
  isArchived: boolean
}

type DeleteWorkspaceProps = Readonly<{
  name: string
  boards: readonly RemainingBoard[] | "loading"
  hasNextPage: boolean
  isFetchingNextPage: boolean
  onLoadMore: () => void
  onDelete: () => void
  deleting: boolean
  error?: string
}>

export function DeleteWorkspace({ name, boards, hasNextPage, isFetchingNextPage, onLoadMore, onDelete, deleting, error }: DeleteWorkspaceProps) {
  const form = useForm({
    resolver: zodResolver(deleteWorkspaceSchema(name)),
    mode: "onChange",
    defaultValues: { confirmation: "" },
  })
  const { isValid } = useFormState({ control: form.control })
  const blocked = boards === "loading" || boards.length > 0

  return (
    <div className="flex max-w-xl flex-col items-start gap-form-gap">
      <p className="text-body text-pretty">Deleting the workspace removes every member from it. Nobody can undo it.</p>
      {boards !== "loading" && boards.length > 0 && (
        <>
          <p className="text-body">Move or delete these boards first.</p>
          <ul aria-label="Boards in this workspace" className="flex list-disc flex-col gap-1 ps-5 text-body">
            {boards.map(board => (
              <li key={board.id}>
                <Link href={board.href} className="underline underline-offset-2">{board.name}</Link>
                {board.isArchived && <Badge variant="secondary" className="ms-2">Archived</Badge>}
              </li>
            ))}
          </ul>
          {hasNextPage && (
            <Button variant="secondary" disabled={isFetchingNextPage} onClick={onLoadMore}>
              {isFetchingNextPage ? "Loading…" : "Load more"}
            </Button>
          )}
        </>
      )}
      <form
        noValidate
        className="flex w-full flex-col items-start gap-2"
        onSubmit={(event) => {
          void form.handleSubmit(() => {
            if (!blocked)
              onDelete()
          })(event)
        }}
      >
        {!blocked && (
          <>
            <Label htmlFor="workspace-delete-confirmation">{`Type ${name} to confirm`}</Label>
            <Controller
              control={form.control}
              name="confirmation"
              render={({ field }) => (
                <Input {...field} id="workspace-delete-confirmation" autoComplete="off" disabled={deleting} />
              )}
            />
          </>
        )}
        {error !== undefined && <FieldError>{error}</FieldError>}
        <Button type="submit" variant="destructive" disabled={blocked || !isValid || deleting}>
          {deleting ? "Deleting…" : "Delete workspace"}
        </Button>
      </form>
    </div>
  )
}
