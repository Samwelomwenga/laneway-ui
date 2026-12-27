"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useLayoutEffect, useState } from "react"
import { FormProvider, useForm, useFormState } from "react-hook-form"
import { FormOutcome } from "@/app/(protected)/settings/form-outcome"
import { usePasswordChecked } from "@/app/(protected)/settings/use-password-checked"
import { Notice } from "@/components/auth/notice"
import { PasswordField } from "@/components/auth/password-field"
import { BusyBar } from "@/components/busy-bar"
import { Button } from "@/components/ui/button"
import { FieldGroup, FieldSet } from "@/components/ui/field"
import { useDataExportStatus, useDownloadData } from "@/hooks/use-data-export"
import { useTimeZone } from "@/hooks/use-profile"
import { useUnsaved } from "@/hooks/use-unsaved"
import { ExportDroppedError } from "@/lib/api/errors"
import { downloadDataSchema } from "@/lib/auth-schemas"
import { DAILY_EXPORTS, exportRefusalCopy, noExportsLeftCopy } from "@/lib/auth/export-copy"
import { formatDateTimeIn } from "@/lib/dates"
import { fileSize } from "@/lib/file-size"
import { focusOnMount } from "@/lib/utils"

const LABEL = "Download your data"

const WHATS_INSIDE = [
  "Your profile, sessions, and terms acceptances",
  "Workspaces, boards, lists, and cards you created",
  "Your comments, checklists, and activity",
  "Files you uploaded",
  "A README that explains every field",
]

export function useDownloadDisclosure() {
  const [state, setState] = useState<"untouched" | "open" | "closed">("untouched")
  // Next hides a page the user left instead of unmounting it, so an open form would still be there on return.
  useLayoutEffect(() => () => setState("untouched"), [])
  return {
    open: state === "open",
    show: () => setState("open"),
    close: () => setState("closed"),
    returnFocusRef: state === "closed"
      ? focusOnMount
      : undefined,
  }
}

/** Must run inside `SignInBlockProvider`. */
export function DownloadData({ onClose }: Readonly<{ onClose: () => void }>) {
  const { mutation, receiving } = useDownloadData()

  return (
    <section ref={focusOnMount} tabIndex={-1} aria-label={LABEL} className="w-full max-w-100 text-start outline-none">
      {mutation.isSuccess && <Saved fileName={mutation.data} onDone={onClose} />}
      {receiving !== null && <Receiving bytes={receiving.bytes} />}
      {receiving === null && !mutation.isSuccess && <DownloadForm mutation={mutation} onCancel={onClose} />}
    </section>
  )
}

function Saved({ fileName, onDone }: Readonly<{ fileName: string, onDone: () => void }>) {
  return (
    <div ref={focusOnMount} tabIndex={-1} className="flex flex-col items-start gap-3 outline-none">
      <Notice className="break-words">{`Saved ${fileName}. Open README.txt inside it first.`}</Notice>
      <Button variant="secondary" onClick={onDone}>Done</Button>
    </div>
  )
}

function Receiving({ bytes }: Readonly<{ bytes: number }>) {
  return (
    <div ref={focusOnMount} tabIndex={-1} className="flex flex-col gap-3 outline-none">
      <BusyBar label="Downloading your data" className="h-2 rounded-full" />
      <p role="status" className="text-body">Keep this page open until it finishes.</p>
      {bytes > 0 && <p className="text-meta text-muted-foreground tabular-nums">{`${fileSize(bytes)} so far`}</p>}
    </div>
  )
}

type DownloadFormProps = Readonly<{
  mutation: ReturnType<typeof useDownloadData>["mutation"]
  onCancel: () => void
}>

function DownloadForm({ mutation, onCancel }: DownloadFormProps) {
  const status = useDataExportStatus().data
  const timeZone = useTimeZone()
  const form = useForm({
    resolver: zodResolver(downloadDataSchema),
    defaultValues: { exportPassword: "" },
  })
  const check = usePasswordChecked(form, { password: "exportPassword" }, mutation, exportRefusalCopy)
  const { isDirty } = useFormState({ control: form.control })
  useUnsaved(isDirty ? LABEL : null)
  const nextStartAt = status?.nextStartAt ?? null
  const spent = nextStartAt !== null

  return (
    <>
      <p className="text-body">Your data comes as a zip. It holds:</p>
      <ul className="mt-1 flex list-disc flex-col gap-1 ps-5 text-body text-muted-foreground">
        {WHATS_INSIDE.map(line => <li key={line}>{line}</li>)}
      </ul>
      <div
        ref={mutation.error instanceof ExportDroppedError
          ? focusOnMount
          : undefined}
        tabIndex={-1}
        className="outline-none"
      >
        <FormOutcome notice={spent
          ? noExportsLeftCopy(formatDateTimeIn(nextStartAt, timeZone), mutation.error)
          : check.notice}
        />
      </div>
      <FormProvider {...form}>
        <form
          noValidate
          method="post"
          className="mt-section-gap"
          onSubmit={(event) => {
            void form.handleSubmit(({ exportPassword }) => check.submit(exportPassword))(event)
          }}
        >
          <FieldGroup>
            <FieldSet disabled={check.blocked || spent}>
              <PasswordField name="exportPassword" label="Password" autoComplete="current-password" />
            </FieldSet>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" variant="secondary" disabled={check.pending || check.blocked || spent}>
                {check.pending
                  ? "Checking…"
                  : "Download"}
              </Button>
              <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
              {status !== undefined && (
                <p className="ms-auto text-meta text-muted-foreground">{`${status.startsLeft} of ${DAILY_EXPORTS} left today`}</p>
              )}
            </div>
          </FieldGroup>
        </form>
      </FormProvider>
    </>
  )
}
