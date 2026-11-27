"use client"

import type { ActionScreen, PageCopy, Screen } from "@/components/email-link/email-link-copy"
import type { FieldErrors, LinkOutcome, PasswordField } from "@/lib/auth/link-outcome"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { startTransition, useActionState, useEffect, useState, useSyncExternalStore } from "react"
import { FIELD_COPY, MISSING } from "@/components/email-link/email-link-copy"
import { ResendVerificationForm } from "@/components/email-link/resend-verification-form"
import { Mascot } from "@/components/mascot"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { postAuthMessage } from "@/lib/auth/broadcast"
import { FALLBACK_ERROR_COPY } from "@/lib/auth/error-copy"

type LinkAction = (form: FormData) => Promise<LinkOutcome>

type Phase = LinkOutcome["phase"] | "working" | "unread" | "missing"

type ScreenProps = Readonly<{ copy: PageCopy, action: LinkAction }>

const READY: LinkOutcome = { phase: "ready", errors: {} }

function tokenInFragment(): string | null {
  const token = new URLSearchParams(location.hash.slice(1)).get("token")
  return token === ""
    ? null
    : token
}

function stripFragment() {
  if (location.hash !== "") {
    history.replaceState(null, "", location.pathname + location.search)
  }
}

function createLinkTokenStore() {
  let taken: string | null | undefined
  const read = (): string | null => {
    taken ??= tokenInFragment()
    return taken
  }
  const subscribe = (onChange: () => void): (() => void) => {
    const listener = () => {
      taken = tokenInFragment()
      stripFragment()
      onChange()
    }
    addEventListener("hashchange", listener)
    return () => removeEventListener("hashchange", listener)
  }
  return { read, subscribe }
}

function notReadOnServer(): undefined {
  return undefined
}

export function EmailLinkScreen({ copy, action }: ScreenProps) {
  const [store] = useState(createLinkTokenStore)
  const token = useSyncExternalStore(store.subscribe, store.read, notReadOnServer)

  // Next routes replaceState through its router, so the first strip can't run during render.
  useEffect(stripFragment, [])

  const key = token === undefined || token === null
    ? String(token)
    : `token:${token}`
  return <LinkScreen key={key} copy={copy} action={action} token={token} />
}

function LinkScreen({ copy, action, token }: ScreenProps & Readonly<{ token: string | null | undefined }>) {
  const router = useRouter()
  const [state, submit, isPending] = useActionState(async (_previous: LinkOutcome, form: FormData): Promise<LinkOutcome> => {
    const errors = emptyFieldErrors(copy, form)
    if (Object.keys(errors).length > 0) {
      return { phase: "ready", errors }
    }
    const outcome = await action(form)
    if (outcome.phase === "done" && copy.done === "sign-in-and-go-to-boards") {
      postAuthMessage({ type: "signed-in" })
      router.replace("/")
    }
    if (outcome.phase === "taken" && copy.taken === undefined) {
      return { phase: "ready", errors: {}, formError: FALLBACK_ERROR_COPY }
    }
    return outcome
  }, READY)

  const phase = phaseOf(token, state, isPending, copy)
  const text = screenText(copy, phase)
  const showsForm = phase === "unread" || phase === "ready" || phase === "working"

  return (
    <main className="@container flex min-h-svh flex-col pb-40">
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <Mascot expression={mascotFor(phase)} size="hero" />
          </EmptyMedia>
          <EmptyTitle
            level={1}
            key={phase}
            ref={state === READY && !isPending
              ? undefined
              : focusHeading}
            tabIndex={-1}
            className="outline-none"
          >
            {text.title}
          </EmptyTitle>
          <EmptyDescription>{text.description}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          {showsForm
            ? (
                <>
                  <form
                    noValidate
                    className="flex w-full flex-col gap-form-gap text-left"
                    onSubmit={(event) => {
                      event.preventDefault()
                      if (typeof token !== "string") {
                        return
                      }
                      const form = new FormData(event.currentTarget)
                      form.set("token", token)
                      startTransition(() => submit(form))
                    }}
                  >
                    {copy.fields.length > 0 && (
                      <FieldGroup>
                        {copy.fields.map(field => (
                          <PasswordInput key={field} field={field} error={errorsOf(state)[field]} disabled={isPending} />
                        ))}
                      </FieldGroup>
                    )}
                    {state.phase === "ready" && state.formError !== undefined && (
                      <p role="alert" className="text-meta text-destructive">{state.formError}</p>
                    )}
                    <Button type="submit" disabled={phase !== "ready"} className="w-full">
                      {phase === "working"
                        ? `${copy.ready.working}…`
                        : copy.ready.button}
                    </Button>
                  </form>
                  <p className="text-meta text-muted-foreground">{copy.lifetime}</p>
                </>
              )
            : <OutcomeActions copy={copy} phase={phase} />}
        </EmptyContent>
      </Empty>
    </main>
  )
}

function phaseOf(token: string | null | undefined, state: LinkOutcome, isPending: boolean, copy: PageCopy): Phase {
  if (token === undefined)
    return "unread"
  if (token === null)
    return "missing"
  if (isPending || (state.phase === "done" && copy.done === "sign-in-and-go-to-boards"))
    return "working"
  return state.phase
}

function errorsOf(state: LinkOutcome): FieldErrors {
  return state.phase === "ready"
    ? state.errors
    : {}
}

function focusHeading(element: HTMLHeadingElement | null) {
  element?.focus()
}

function emptyFieldErrors(copy: PageCopy, form: FormData): FieldErrors {
  const errors: FieldErrors = {}
  for (const field of copy.fields) {
    if (form.get(field) === "") {
      errors[field] = FIELD_COPY[field].empty
    }
  }
  return errors
}

function mascotFor(phase: Phase) {
  if (phase === "done")
    return "pleased" as const
  if (phase === "working")
    return "waiting" as const
  if (phase === "ready" || phase === "unread")
    return "neutral" as const
  return "puzzled" as const
}

function outcomeScreen(copy: PageCopy, phase: Phase): ActionScreen | undefined {
  if (phase === "done" && copy.done !== "sign-in-and-go-to-boards")
    return copy.done
  if (phase === "taken")
    return copy.taken
  if (phase === "dead")
    return copy.dead
  return undefined
}

function screenText(copy: PageCopy, phase: Phase): Screen {
  return phase === "missing"
    ? MISSING
    : outcomeScreen(copy, phase) ?? copy.ready
}

function PasswordInput({ field, error, disabled }: Readonly<{
  field: PasswordField
  error?: string
  disabled: boolean
}>) {
  const [shown, setShown] = useState(false)
  const { label, hint, autoComplete } = FIELD_COPY[field]
  const invalid = error !== undefined

  return (
    <Field data-invalid={invalid ? true : undefined}>
      <div className="flex items-baseline justify-between gap-2">
        <FieldLabel htmlFor={field}>{label}</FieldLabel>
        <button
          type="button"
          aria-controls={field}
          className="text-meta text-muted-foreground underline-offset-2 hover:underline"
          onClick={() => setShown(current => !current)}
        >
          {shown ? "Hide" : "Show"}
        </button>
      </div>
      <Input
        id={field}
        name={field}
        type={shown ? "text" : "password"}
        autoComplete={autoComplete}
        disabled={disabled}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={invalid
          ? `${field}-error ${field}-hint`
          : `${field}-hint`}
      />
      {invalid && <FieldError id={`${field}-error`}>{error}</FieldError>}
      <FieldDescription id={`${field}-hint`}>{hint}</FieldDescription>
    </Field>
  )
}

function OutcomeActions({ copy, phase }: Readonly<{ copy: PageCopy, phase: Phase }>) {
  const screen = outcomeScreen(copy, phase)
  if (screen === undefined) {
    return null
  }
  const { action } = screen
  const dead = phase === "dead"
    ? copy.dead
    : undefined

  return (
    <div className="flex w-full flex-col items-center gap-4">
      {dead?.resend === true && <ResendVerificationForm />}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button
          variant={dead?.resend === true
            ? "secondary"
            : "default"}
          nativeButton={false}
          render={<Link href={action.href} />}
        >
          {action.label}
        </Button>
        {dead?.secondary !== undefined && (
          <Button variant="ghost" nativeButton={false} render={<Link href={dead.secondary.href} />}>
            {dead.secondary.label}
          </Button>
        )}
      </div>
      {dead?.afterword !== undefined && (
        <p className="text-body text-muted-foreground">
          {dead.afterword.text}
          {" "}
          <Link href={dead.afterword.link.href} className="text-foreground underline underline-offset-2">
            {dead.afterword.link.label}
          </Link>
        </p>
      )}
    </div>
  )
}
