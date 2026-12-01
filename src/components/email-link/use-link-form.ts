"use client"

import type { UseMutationResult } from "@tanstack/react-query"
import type { SubmitEventHandler } from "react"
import type { DefaultValues, FieldValues, Path, UseFormReturn } from "react-hook-form"
import type { z } from "zod"
import type { LinkToken } from "@/components/email-link/use-link-token"
import type { LinkOutcome } from "@/lib/auth/link-outcome"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { FALLBACK_ERROR_COPY } from "@/lib/auth/error-copy"
import { linkOutcome } from "@/lib/auth/link-outcome"

export type LinkPhase = "unread" | "missing" | "ready" | "working" | "done" | "dead" | "taken"

type LinkMutation<T extends FieldValues> = Pick<UseMutationResult, "isIdle" | "isPending" | "isSuccess"> & Readonly<{
  error: Error | null
  mutate: (variables: T & { token: string }, options: { onError: (error: Error) => void }) => void
}>

type Options<T extends FieldValues> = Readonly<{
  token: LinkToken
  schema: z.ZodType<T, T>
  defaultValues: DefaultValues<T>
  mutation: LinkMutation<T>
  canBeTaken?: boolean
}>

type LinkForm<T extends FieldValues, P extends LinkPhase> = Readonly<{
  form: UseFormReturn<T>
  phase: P
  formError?: string
  focus: boolean
  onSubmit: SubmitEventHandler<HTMLFormElement>
}>

export function useLinkForm<T extends FieldValues>(options: Options<T> & Readonly<{ canBeTaken: true }>): LinkForm<T, LinkPhase>
export function useLinkForm<T extends FieldValues>(options: Options<T> & Readonly<{ canBeTaken?: false }>): LinkForm<T, Exclude<LinkPhase, "taken">>
export function useLinkForm<T extends FieldValues>({ token, schema, defaultValues, mutation, canBeTaken = false }: Options<T>): LinkForm<T, LinkPhase> {
  const form = useForm<T>({
    resolver: zodResolver(schema),
    defaultValues,
  })

  const failure = mutation.error === null
    ? null
    : settledFailure(linkOutcome(mutation.error), canBeTaken)

  const onSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    void form.handleSubmit((values) => {
      if (token.state !== "present") {
        return
      }
      mutation.mutate({ ...values, token: token.value }, {
        onError: (error) => {
          const outcome = linkOutcome(error)
          if (outcome.phase !== "ready") {
            return
          }
          for (const [field, message] of Object.entries(outcome.errors)) {
            form.setError(field as Path<T>, { type: "server", message })
          }
        },
      })
    })(event)
  }

  return {
    form,
    phase: phaseOf(token, mutation, failure),
    formError: failure?.phase === "ready"
      ? failure.formError
      : undefined,
    focus: !mutation.isIdle,
    onSubmit,
  }
}

function settledFailure(outcome: LinkOutcome, canBeTaken: boolean): LinkOutcome {
  return outcome.phase === "taken" && !canBeTaken
    ? { phase: "ready", errors: {}, formError: FALLBACK_ERROR_COPY }
    : outcome
}

function phaseOf(token: LinkToken, mutation: Pick<UseMutationResult, "isPending" | "isSuccess">, failure: LinkOutcome | null): LinkPhase {
  switch (token.state) {
    case "unread":
      return "unread"
    case "missing":
      return "missing"
    case "present":
      if (mutation.isPending) {
        return "working"
      }
      if (mutation.isSuccess) {
        return "done"
      }
      return failure?.phase ?? "ready"
  }
}
