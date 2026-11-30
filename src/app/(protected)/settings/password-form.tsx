"use client"

import type { Session } from "@/lib/sessions"
import { zodResolver } from "@hookform/resolvers/zod"
import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { FormProvider, useForm, useFormState } from "react-hook-form"
import { z } from "zod"
import { changePassword } from "@/app/(protected)/settings/actions"
import { FormOutcome } from "@/app/(protected)/settings/form-outcome"
import { usePasswordChecked } from "@/app/(protected)/settings/use-password-checked"
import { PasswordField } from "@/components/auth/password-field"
import { Button } from "@/components/ui/button"
import { FieldGroup, FieldSet } from "@/components/ui/field"
import { sessionQueries } from "@/hooks/use-sessions"
import { useUnsaved } from "@/hooks/use-unsaved"
import { newPasswordField } from "@/lib/auth/form-fields"
import { signedOutSessions } from "@/lib/sessions"
import { describeUserAgent } from "@/lib/user-agent"

const LOST_CHANGE_LABEL = "Change your password"

const PASSWORD_FIELDS = z.object({
  currentPassword: z.string().min(1, { error: "Enter your current password." }),
  newPassword: newPasswordField,
})

type EndedSession = { id: string, device: string }

type EndedSessions = { known: true, sessions: EndedSession[] } | { known: false }

function endedSessions(before: Session[] | null, after: Session[] | null): EndedSessions {
  if (before === null || after === null) {
    return { known: false }
  }
  const sessions = signedOutSessions(before, after).map(session => ({
    id: session.id,
    device: describeUserAgent(session.userAgent),
  }))
  return { known: true, sessions }
}

export function PasswordForm({ returnTo }: Readonly<{ returnTo: string }>) {
  const queryClient = useQueryClient()
  const [ended, setEnded] = useState<EndedSessions | null>(null)
  const form = useForm({
    resolver: zodResolver(PASSWORD_FIELDS),
    defaultValues: { currentPassword: "", newPassword: "" },
  })
  const check = usePasswordChecked(form, { currentPassword: "currentPassword", newPassword: "newPassword" })
  const { isDirty } = useFormState({ control: form.control })
  useUnsaved(isDirty ? LOST_CHANGE_LABEL : null)

  async function readSessions(): Promise<Session[] | null> {
    return queryClient.query({
      ...sessionQueries.list(),
      staleTime: 0,
    }).catch(() => null)
  }

  return (
    <>
      {ended !== null && <PasswordChanged ended={ended} />}
      <FormOutcome notice={check.notice} />
      <FormProvider {...form}>
        <form
          noValidate
          className="mt-section-gap max-w-100"
          onSubmit={(event) => {
            void form.handleSubmit((values) => {
              setEnded(null)
              const before = readSessions()
              check.submit({
                send: async () => {
                  await before
                  return changePassword(values, returnTo)
                },
                lostChangeLabel: LOST_CHANGE_LABEL,
                onDone: async () => {
                  const [earlier, later] = await Promise.all([
                    before,
                    readSessions(),
                  ])
                  form.reset()
                  setEnded(endedSessions(earlier, later))
                },
              })
            })(event)
          }}
        >
          <FieldSet disabled={check.blocked}>
            <FieldGroup>
              <PasswordField name="currentPassword" label="Current password" autoComplete="current-password" />
              <PasswordField
                name="newPassword"
                label="New password"
                hint="Use 8 to 128 characters. Leave out your username, your email, and the word laneway."
                autoComplete="new-password"
              />
              <div>
                <Button type="submit" disabled={check.pending}>
                  {check.pending
                    ? "Checking…"
                    : "Change password"}
                </Button>
              </div>
            </FieldGroup>
          </FieldSet>
        </form>
      </FormProvider>
    </>
  )
}

function PasswordChanged({ ended }: Readonly<{ ended: EndedSessions }>) {
  return (
    <div role="status" className="mb-6 max-w-120 rounded-list bg-success/10 p-4 text-body">
      <p className="font-semibold">Your password changed.</p>
      <SignedOutDevices ended={ended} />
      <p className="mt-2 text-meta text-muted-foreground">We emailed you about the change.</p>
    </div>
  )
}

function SignedOutDevices({ ended }: Readonly<{ ended: EndedSessions }>) {
  if (!ended.known) {
    return <p className="mt-1">Every other device was signed out.</p>
  }
  if (ended.sessions.length === 0) {
    return <p className="mt-1">No other devices were signed in.</p>
  }
  return (
    <>
      <p className="mt-1">These devices were signed out:</p>
      <ul className="mt-1 list-disc ps-5">
        {ended.sessions.map(session => <li key={session.id}>{session.device}</li>)}
      </ul>
    </>
  )
}
