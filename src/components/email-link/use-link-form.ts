"use client"

import type { SubmitEventHandler } from "react"
import type { DefaultValues, FieldErrors, FieldValues, UseFormReturn } from "react-hook-form"
import type { z } from "zod"
import type { LinkToken } from "@/components/email-link/use-link-token"
import type { LinkOutcome } from "@/lib/auth/link-outcome"
import { zodResolver } from "@hookform/resolvers/zod"
import { startTransition, useActionState } from "react"
import { useForm } from "react-hook-form"
import { FALLBACK_ERROR_COPY } from "@/lib/auth/error-copy"

export type LinkPhase = "unread" | "missing" | "ready" | "working" | "done" | "dead" | "taken"

type Settled<T extends FieldValues> = Readonly<{
  phase: "ready" | "done" | "dead" | "taken"
  fieldErrors?: FieldErrors<T>
  formError?: string
  pressed: boolean
}>

type Options<T extends FieldValues> = Readonly<{
  token: LinkToken
  schema: z.ZodType<T, T>
  defaultValues: DefaultValues<T>
  action: (form: FormData) => Promise<LinkOutcome>
  canBeTaken?: boolean
  onDone?: () => void
}>

type LinkForm<T extends FieldValues, P extends LinkPhase> = Readonly<{
  form: UseFormReturn<T>
  phase: P
  formError?: string
  focus: boolean
  onSubmit: SubmitEventHandler<HTMLFormElement>
}>

const UNPRESSED = { phase: "ready", pressed: false } as const

function serverFieldErrors<T extends FieldValues>(errors: Readonly<Record<string, string | undefined>>): FieldErrors<T> | undefined {
  const entries = Object.entries(errors).map(([field, message]) => [
    field,
    { type: "server", message },
  ])
  return entries.length > 0
    ? Object.fromEntries(entries) as FieldErrors<T>
    : undefined
}

export function useLinkForm<T extends FieldValues>(options: Options<T> & Readonly<{ canBeTaken: true }>): LinkForm<T, LinkPhase>
export function useLinkForm<T extends FieldValues>(options: Options<T> & Readonly<{ canBeTaken?: false }>): LinkForm<T, Exclude<LinkPhase, "taken">>
export function useLinkForm<T extends FieldValues>({ token, schema, defaultValues, action, canBeTaken = false, onDone }: Options<T>): LinkForm<T, LinkPhase> {
  const [settled, run, isPending] = useActionState(async (_previous: Settled<T>, data: FormData): Promise<Settled<T>> => {
    const outcome = await action(data)
    switch (outcome.phase) {
      case "ready":
        return {
          phase: "ready",
          fieldErrors: serverFieldErrors<T>(outcome.errors),
          formError: outcome.formError,
          pressed: true,
        }
      case "taken":
        return canBeTaken
          ? { phase: "taken", pressed: true }
          : { phase: "ready", formError: FALLBACK_ERROR_COPY, pressed: true }
      case "done":
        onDone?.()
        return { phase: "done", pressed: true }
      case "dead":
        return { phase: "dead", pressed: true }
    }
  }, UNPRESSED)

  const form = useForm<T>({
    resolver: zodResolver(schema),
    defaultValues,
    errors: settled.fieldErrors,
  })

  const onSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    void form.handleSubmit((values) => {
      if (token.state !== "present") {
        return
      }
      const data = new FormData()
      data.set("token", token.value)
      for (const [name, value] of Object.entries(values)) {
        data.set(name, String(value))
      }
      startTransition(() => run(data))
    })(event)
  }

  return {
    form,
    phase: phaseOf(token, settled, isPending),
    formError: isPending
      ? undefined
      : settled.formError,
    focus: isPending || settled.pressed,
    onSubmit,
  }
}

function phaseOf<T extends FieldValues>(token: LinkToken, settled: Settled<T>, isPending: boolean): LinkPhase {
  switch (token.state) {
    case "unread":
      return "unread"
    case "missing":
      return "missing"
    case "present":
      return isPending
        ? "working"
        : settled.phase
  }
}
