"use client"

import type { GoogleConfirmation } from "@/hooks/use-google-confirmation"
import { zodResolver } from "@hookform/resolvers/zod"
import { CheckmarkCircle02Icon, Clock01Icon } from "@hugeicons/core-free-icons"
import { useState } from "react"
import { FormProvider, useForm, useFormState, useWatch } from "react-hook-form"
import { ConfirmedWithGoogle, ConfirmWithGoogleFirst } from "@/app/(protected)/settings/confirm-with-google"
import { FormOutcome } from "@/app/(protected)/settings/form-outcome"
import { GoogleReturnNotice } from "@/app/(protected)/settings/google-return-notice"
import { confirmedRefusalCopy } from "@/app/(protected)/settings/password-checked-failure"
import { usePasswordChecked } from "@/app/(protected)/settings/use-password-checked"
import { Notice } from "@/components/auth/notice"
import { PasswordField } from "@/components/auth/password-field"
import { TextField } from "@/components/auth/text-field"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { FieldGroup, FieldSet } from "@/components/ui/field"
import { useChangeEmail } from "@/hooks/use-auth"
import { useGoogleConfirmation } from "@/hooks/use-google-confirmation"
import { useUnsaved } from "@/hooks/use-unsaved"
import { changeEmailSchema, pendingEmailSchema } from "@/lib/auth-schemas"
import { cn } from "@/lib/utils"

type PendingChange = { address: string, expiresAt: string }

type EmailSettingsProps = Readonly<{
  email: string
  pending: PendingChange | null
}>

export function EmailSettings({ email, pending }: EmailSettingsProps) {
  const [notice, setNotice] = useState<string | null>(null)
  const confirmation = useGoogleConfirmation("Email", "changeEmail")

  return (
    <>
      {notice !== null && <Notice className="mb-6 max-w-120">{notice}</Notice>}
      {confirmation.isAsking && <GoogleReturnNotice googleReturn={confirmation.googleReturn} purpose="confirm" />}
      {confirmation.proof === "google" && !confirmation.isAsking && (
        <div className={cn(pending !== null && "mb-6")}><ConfirmedWithGoogle /></div>
      )}
      {pending !== null && (
        <PendingSteps email={email} pending={pending}>
          {!confirmation.isAsking && <PendingForm key={confirmation.proof} email={email} pending={pending} confirmation={confirmation} onDone={setNotice} />}
        </PendingSteps>
      )}
      {confirmation.isAsking
        ? (
            <ConfirmWithGoogleFirst
              confirmation={confirmation}
              why={pending === null
                ? "Google confirms it's you before you change your email."
                : "Google confirms it's you before you send the link again, cancel the change, or pick another email."}
            />
          )
        : <ChangeEmailForm key={confirmation.proof} confirmation={confirmation} onSubmitStart={() => setNotice(null)} />}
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
  email: string
  pending: PendingChange
  children: React.ReactNode
}>

function PendingSteps({ email, pending, children }: PendingStepsProps) {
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
      {children}
    </section>
  )
}

type PendingFormProps = Readonly<{
  email: string
  pending: PendingChange
  confirmation: GoogleConfirmation
  onDone: (notice: string) => void
}>

function PendingForm({ email, pending, confirmation, onDone }: PendingFormProps) {
  const hasPassword = confirmation.proof === "password"
  const changeEmail = useChangeEmail(confirmation)
  const form = useForm({
    resolver: zodResolver(pendingEmailSchema(confirmation.proof)),
    defaultValues: {
      pendingPassword: hasPassword ? "" : undefined,
    },
  })
  const check = usePasswordChecked(form, { password: "pendingPassword" }, changeEmail, hasPassword ? undefined : confirmedRefusalCopy)

  function send(newEmail: string, lostChange: string, notice: string) {
    void form.handleSubmit(({ pendingPassword }) => check.submit({ password: pendingPassword, newEmail, lostChange }, () => {
      form.reset()
      confirmation.spend()
      onDone(notice)
    }))()
  }

  return (
    <>
      <FormOutcome notice={check.notice} />
      <FormProvider {...form}>
        <form noValidate method="post" className="mt-section-gap" onSubmit={event => event.preventDefault()}>
          <FieldSet disabled={check.blocked}>
            <FieldGroup>
              {hasPassword && (
                <PasswordField
                  name="pendingPassword"
                  label="Password"
                  hint="To send the link again or cancel the change, enter your password."
                  autoComplete="current-password"
                />
              )}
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
          </FieldSet>
        </form>
      </FormProvider>
    </>
  )
}

type ChangeEmailFormProps = Readonly<{
  confirmation: GoogleConfirmation
  onSubmitStart: () => void
}>

function ChangeEmailForm({ confirmation, onSubmitStart }: ChangeEmailFormProps) {
  const hasPassword = confirmation.proof === "password"
  const changeEmail = useChangeEmail(confirmation)
  const form = useForm({
    resolver: zodResolver(changeEmailSchema(confirmation.proof)),
    defaultValues: {
      newEmail: "",
      emailPassword: hasPassword ? "" : undefined,
    },
  })
  const check = usePasswordChecked(
    form,
    { newEmail: "newEmail", password: "emailPassword" },
    changeEmail,
    hasPassword ? undefined : confirmedRefusalCopy,
  )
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
          method="post"
          className="mt-section-gap max-w-100"
          onSubmit={(event) => {
            void form.handleSubmit((values) => {
              onSubmitStart()
              check.submit({ newEmail: values.newEmail, password: values.emailPassword, lostChange: lostChangeLabel }, () => {
                form.reset()
                confirmation.spend()
              })
            })(event)
          }}
        >
          <FieldSet disabled={check.blocked}>
            <FieldGroup>
              <TextField name="newEmail" label="New email" type="email" autoComplete="email" />
              {hasPassword && <PasswordField name="emailPassword" label="Password" autoComplete="current-password" />}
              <div>
                <Button type="submit" disabled={check.pending}>
                  {check.pending
                    ? "Checking…"
                    : "Send confirmation link"}
                </Button>
              </div>
            </FieldGroup>
          </FieldSet>
        </form>
      </FormProvider>
    </>
  )
}
