"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { FormProvider, useForm } from "react-hook-form"
import { CreateActions, nameError, NameField, VisibilityField } from "@/components/create/create-fields"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"
import { useCreateWorkspace } from "@/hooks/use-workspaces"
import { createWorkspaceSchema } from "@/lib/board-schemas"

type CreateWorkspaceDialogProps = Readonly<{
  open: boolean
  onClose: () => void
}>

export function CreateWorkspaceDialog({ open, onClose }: CreateWorkspaceDialogProps) {
  const create = useCreateWorkspace()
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
        <DialogTitle>Create a workspace</DialogTitle>
        <CreateWorkspaceForm create={create} busy={busy} onCancel={onClose} />
      </DialogContent>
    </Dialog>
  )
}

type CreateWorkspaceFormProps = Readonly<{
  create: ReturnType<typeof useCreateWorkspace>
  busy: boolean
  onCancel: () => void
}>

function CreateWorkspaceForm({ create, busy, onCancel }: CreateWorkspaceFormProps) {
  const form = useForm({
    resolver: zodResolver(createWorkspaceSchema),
    defaultValues: { name: "", visibility: "Private" as const },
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
          <VisibilityField options={createWorkspaceSchema.shape.visibility.options} />
          <CreateActions error={create.error} busy={busy} label="Create workspace" onCancel={onCancel} />
        </FieldGroup>
      </form>
    </FormProvider>
  )
}
