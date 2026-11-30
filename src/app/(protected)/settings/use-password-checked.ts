"use client"

import type { FieldValues, Path, UseFormReturn } from "react-hook-form"
import type { PasswordCheckedResult } from "@/app/(protected)/settings/actions"
import { useState, useTransition } from "react"
import { useSignInBlock } from "@/app/(protected)/settings/sign-in-block"
import { FALLBACK_ERROR_COPY, tooManyIncorrectPasswordsCopy } from "@/lib/auth/error-copy"
import { useRecordLostChange } from "@/lib/auth/lost-changes"

type Submission = {
  send: () => Promise<PasswordCheckedResult>
  lostChangeLabel: string
  onDone: () => void | Promise<void>
}

type Outcome = { kind: "none" } | { kind: "blocked" } | { kind: "message", text: string }

/** An API field missing from `fields` shows its copy as `notice`. */
export function usePasswordChecked<T extends FieldValues>(form: UseFormReturn<T>, fields: Readonly<Partial<Record<string, Path<T>>>>) {
  const recordLostChange = useRecordLostChange()
  const block = useSignInBlock()
  const [outcome, setOutcome] = useState<Outcome>({ kind: "none" })
  const [pending, startTransition] = useTransition()

  function submit({ send, lostChangeLabel, onDone }: Submission) {
    setOutcome({ kind: "none" })
    startTransition(async () => {
      const result = await send()
      if (result.ok) {
        await onDone()
        return
      }
      switch (result.reason) {
        case "notAuthenticated":
          recordLostChange(result, lostChangeLabel)
          return
        case "blocked":
          block.report(result.retryAfterSeconds)
          setOutcome({ kind: "blocked" })
          return
        case "invalid":
          showFieldErrors(result.errors)
          return
        case "refused":
          setOutcome({ kind: "message", text: result.message })
          return
        case "failed":
          setOutcome({ kind: "message", text: FALLBACK_ERROR_COPY })
      }
    })
  }

  function showFieldErrors(errors: Readonly<Partial<Record<string, string>>>) {
    for (const [apiField, message = FALLBACK_ERROR_COPY] of Object.entries(errors)) {
      const field = fields[apiField]
      if (field === undefined) {
        setOutcome({ kind: "message", text: message })
      }
      else {
        form.setError(field, { type: "server", message })
      }
    }
  }

  return {
    submit,
    pending,
    blocked: block.blocked,
    notice: noticeOf(outcome, block.blocked, block.secondsLeft),
  }
}

function noticeOf(outcome: Outcome, blocked: boolean, secondsLeft: number): string | null {
  switch (outcome.kind) {
    case "blocked":
      return blocked
        ? tooManyIncorrectPasswordsCopy(secondsLeft)
        : null
    case "message":
      return outcome.text
    case "none":
      return null
  }
}
