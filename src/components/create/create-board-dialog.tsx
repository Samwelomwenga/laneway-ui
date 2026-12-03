"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { FormProvider, useForm } from "react-hook-form"
import { CreateActions, nameError, NameField, VisibilityField } from "@/components/create/create-fields"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"
import { useCreateBoard } from "@/hooks/use-boards"
import { createBoardSchema } from "@/lib/board-schemas"

type CreateBoardDialogProps = Readonly<{
  workspaceId: string
  open: boolean
  onClose: () => void
}>

export function CreateBoardDialog({ workspaceId, open, onClose }: CreateBoardDialogProps) {
  const create = useCreateBoard(workspaceId)
  const busy = create.isPending || create.isSuccess
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) {
          onClose()
        }
      }}
      onOpenChangeComplete={(next) => {
        if (!next) {
          create.reset()
        }
      }}
    >
      <DialogContent closeClassName={busy ? "invisible" : undefined}>
        <DialogTitle>Create a board</DialogTitle>
        <CreateBoardForm create={create} busy={busy} onCancel={onClose} />
      </DialogContent>
    </Dialog>
  )
}

type CreateBoardFormProps = Readonly<{
  create: ReturnType<typeof useCreateBoard>
  busy: boolean
  onCancel: () => void
}>

function CreateBoardForm({ create, busy, onCancel }: CreateBoardFormProps) {
  const form = useForm({
    resolver: zodResolver(createBoardSchema),
    defaultValues: { name: "", visibility: "Workspace" as const },
  })
  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="mt-section-gap"
        onSubmit={(event) => {
          void form.handleSubmit((values) => {
            create.mutate(values, {
              onError: (error) => {
                const message = nameError(error)
                if (message !== undefined) {
                  form.setError("name", { type: "server", message })
                }
              },
            })
          })(event)
        }}
      >
        <FieldGroup>
          <NameField />
          <VisibilityField options={createBoardSchema.shape.visibility.options} />
          <CreateActions error={create.error} busy={busy} label="Create board" onCancel={onCancel} />
        </FieldGroup>
      </form>
    </FormProvider>
  )
}
