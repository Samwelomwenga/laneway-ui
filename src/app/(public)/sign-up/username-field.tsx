"use client"

import { useEffect, useId, useState } from "react"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { accountFreeCopy } from "@/lib/auth/error-copy"

const CHECK_DELAY_MS = 400

const USERNAME = /^[a-z0-9][a-z0-9_-]{2,49}$/

type CheckResult = "available" | "taken" | "unchecked"

type UsernameStatus = "idle" | "invalid" | "checking" | CheckResult

/** laneway-api's `Usernames.Normalize`: trim, then lowercase ASCII letters only. */
function normalize(username: string): string {
  return username.trim().replaceAll(/[A-Z]/g, letter => letter.toLowerCase())
}

async function checkUsername(name: string, signal: AbortSignal): Promise<CheckResult> {
  const response = await fetch(`/data/username-available?${new URLSearchParams({ username: name })}`, {
    signal,
    headers: { accept: "application/json" },
  })
  if (!response.ok) {
    return "unchecked"
  }
  const body = await response.json() as { data: { available: boolean } | null }
  return body.data?.available
    ? "available"
    : "taken"
}

function UsernameMessage({ status, id }: Readonly<{ status: UsernameStatus, id: string }>) {
  if (status === "taken") {
    return <FieldError id={id}>Someone already has that username. Try another.</FieldError>
  }
  if (status === "invalid") {
    return <FieldError id={id}>Use 3 to 50 of a-z, 0-9, _ and -, starting with a letter or digit.</FieldError>
  }
  if (status === "available") {
    return <FieldDescription id={id} className="text-success">That one's free.</FieldDescription>
  }
  if (status === "unchecked") {
    return <FieldDescription id={id}>{accountFreeCopy.usernameCheckUnavailable}</FieldDescription>
  }
  return (
    <FieldDescription id={id}>
      {status === "checking"
        ? "Checking…"
        : "3 to 50 characters: a-z, 0-9, _ and -."}
    </FieldDescription>
  )
}

type UsernameFieldProps = Readonly<{
  defaultValue: string
  refused: { username: string, taken: boolean } | null
}>

export function UsernameField({ defaultValue, refused }: UsernameFieldProps) {
  const id = useId()
  const [username, setUsername] = useState(defaultValue)
  const [checked, setChecked] = useState<{ name: string, result: CheckResult } | null>(null)
  const name = normalize(username)
  const valid = USERNAME.test(name)

  useEffect(() => {
    if (!valid) {
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(() => {
      checkUsername(name, controller.signal)
        .then(result => setChecked({ name, result }))
        .catch(() => {
          if (!controller.signal.aborted) {
            setChecked({ name, result: "unchecked" })
          }
        })
    }, CHECK_DELAY_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [name, valid])

  const status = usernameStatus({
    name,
    valid,
    checked,
    refused: refused && {
      ...refused,
      username: normalize(refused.username),
    },
  })

  return (
    <Field>
      <FieldLabel htmlFor={id}>Username</FieldLabel>
      <Input
        id={id}
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        value={username}
        onChange={event => setUsername(event.target.value)}
        aria-invalid={status === "taken" || status === "invalid" || undefined}
        aria-describedby={`${id}-message`}
      />
      <UsernameMessage status={status} id={`${id}-message`} />
    </Field>
  )
}

type StatusInputs = {
  name: string
  valid: boolean
  checked: { name: string, result: CheckResult } | null
  refused: { username: string, taken: boolean } | null
}

function usernameStatus({ name, valid, checked, refused }: StatusInputs): UsernameStatus {
  if (refused?.username === name) {
    return refused.taken
      ? "taken"
      : "invalid"
  }
  if (name === "") {
    return "idle"
  }
  if (!valid) {
    return "invalid"
  }
  return checked?.name === name
    ? checked.result
    : "checking"
}
