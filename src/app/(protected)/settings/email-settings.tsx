"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CheckmarkCircle02Icon, Clock01Icon } from "@hugeicons/core-free-icons"
import { useState } from "react"
import { FormProvider, useForm, useFormState, useWatch } from "react-hook-form"
import { z } from "zod"
import { changeEmail } from "@/app/(protected)/settings/actions"
import { FormOutcome } from "@/app/(protected)/settings/form-outcome"
import { usePasswordChecked } from "@/app/(protected)/settings/use-password-checked"
import { Notice } from "@/components/auth/notice"
import { PasswordField } from "@/components/auth/password-field"
import { TextField } from "@/components/auth/text-field"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { useUnsaved } from "@/hooks/use-unsaved"
import { cn } from "@/lib/utils"

const passwordField = z.string().min(1, { error: "Enter your password." })

const CHANGE_FIELDS = z.object({
  newEmail: z.email({
    error: issue => issue.input === ""
      ? "Enter the new email."
      : "Enter an email address like sam@example.com.",
  }),
  password: passwordField,
})

const PENDING_FIELDS = z.object({ pendingPassword: passwordField })

type PendingChange = { address: string, expiresAt: string }

type EmailSettingsProps = Readonly<{
  returnTo: string
  email: string
  pending: PendingChange | null
}>

export function EmailSettings({ returnTo, email, pending }: EmailSettingsProps) {
  const [notice, setNotice] = useState<string | null>(null)

  return (
    <>
      {notice !== null && <Notice className="mb-6 max-w-120">{notice}</Notice>}
      {pending !== null && (
        <PendingSteps returnTo={returnTo} email={email} pending={pending} onDone={setNotice} />
      )}
      <ChangeEmailForm returnTo={returnTo} onSubmitStart={() => setNotice(null)} />
    </>
  )
}

function Step({ state, children }: Readonly<{ state: "done" | "waiting" | "later", children: React.ReactNode }>) {
  return (
    <li className="flex gap-3">
      <Icon
        icon={state === "done"
          ? CheckmarkCircle02Icon
          : Clock01Icon}
        className={cn("mt-1 shrink-0", {
          "text-success": state === "done",
          "text-muted-foreground": state === "later",
        })}
      />
      <div className={cn(state === "later" && "text-muted-foreground")}>{children}</div>
    </li>
  )
}

type PendingStepsProps = Readonly<{
  returnTo: string
  email: string
  pending: PendingChange
  onDone: (notice: string) => void
}>

function PendingSteps({ returnTo, email, pending, onDone }: PendingStepsProps) {
  const form = useForm({
    resolver: zodResolver(PENDING_FIELDS),
    defaultValues: { pendingPassword: "" },
  })
  const check = usePasswordChecked(form, { password: "pendingPassword" })

  function send(newEmail: string, lostChangeLabel: string, notice: string) {
    void form.handleSubmit(({ pendingPassword }) => check.submit({
      send: async () => changeEmail({ password: pendingPassword, newEmail }, returnTo),
      lostChangeLabel,
      onDone: () => {
        form.reset()
        onDone(notice)
      },
    }))()
  }

  return (
    <section aria-labelledby="pending-email-heading" className="mb-8 max-w-120 rounded-list bg-list p-5">
      <h3 id="pending-email-heading" className="text-heading break-words">
        Changing to
        {" "}
        {pending.address}
      </h3>
      <ol className="mt-3 flex flex-col gap-3 text-body">
        <Step state="done">You asked for the change.</Step>
        <Step state="waiting">
          {`Open the link we sent to ${pending.address}. It lasts 24 hours, until ${pending.expiresAt}.`}
        </Step>
        <Step state="later">
          {`You sign in with ${email} until then. Once you open the link, we email ${email} a link to undo the change for 7 days.`}
        </Step>
      </ol>
      <FormOutcome notice={check.notice} />
      <FormProvider {...form}>
        <form noValidate className="mt-section-gap" onSubmit={event => event.preventDefault()}>
          <fieldset disabled={check.blocked} className="contents">
            <FieldGroup>
              <PasswordField
                name="pendingPassword"
                label="Password"
                hint="To send the link again or cancel the change, enter your password."
                autoComplete="current-password"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  disabled={check.pending}
                  onClick={() => send(
                    pending.address,
                    `Change your email to ${pending.address}`,
                    `We sent a new link to ${pending.address}.`,
                  )}
                >
                  Send again
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={check.pending}
                  onClick={() => send(
                    email,
                    `Cancel your email change to ${pending.address}`,
                    `Your email change is cancelled. You still sign in with ${email}.`,
                  )}
                >
                  Cancel change
                </Button>
              </div>
            </FieldGroup>
          </fieldset>
        </form>
      </FormProvider>
    </section>
  )
}

function ChangeEmailForm({ returnTo, onSubmitStart }: Readonly<{ returnTo: string, onSubmitStart: () => void }>) {
  const form = useForm({
    resolver: zodResolver(CHANGE_FIELDS),
    defaultValues: { newEmail: "", password: "" },
  })
  const check = usePasswordChecked(form, { newEmail: "newEmail", password: "password" })
  const newEmail = useWatch({ control: form.control, name: "newEmail" }).trim()
  const { isDirty } = useFormState({ control: form.control })
  const lostChangeLabel = newEmail === ""
    ? "Change your email"
    : `Change your email to ${newEmail}`
  useUnsaved(isDirty ? lostChangeLabel : null)

  return (
    <>
      <FormOutcome notice={check.notice} />
      <FormProvider {...form}>
        <form
          noValidate
          className="mt-section-gap max-w-100"
          onSubmit={(event) => {
            void form.handleSubmit((values) => {
              onSubmitStart()
              check.submit({
                send: async () => changeEmail(values, returnTo),
                lostChangeLabel,
                onDone: () => form.reset(),
              })
            })(event)
          }}
        >
          <fieldset disabled={check.blocked} className="contents">
            <FieldGroup>
              <TextField name="newEmail" label="New email" type="email" autoComplete="email" />
              <PasswordField name="password" label="Password" autoComplete="current-password" />
              <div>
                <Button type="submit" disabled={check.pending}>
                  {check.pending
                    ? "Checking…"
                    : "Send confirmation link"}
                </Button>
              </div>
            </FieldGroup>
          </fieldset>
        </form>
      </FormProvider>
    </>
  )
}
