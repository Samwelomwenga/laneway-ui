import type { FieldErrors, FieldValues } from "react-hook-form"

export function formDataOf(values: Readonly<Record<string, unknown>>): FormData {
  const data = new FormData()
  for (const [name, value] of Object.entries(values)) {
    data.set(name, String(value))
  }
  return data
}

export function serverFieldErrors<T extends FieldValues>(errors: Readonly<Record<string, string | undefined>>): FieldErrors<T> | undefined {
  const entries = Object.entries(errors)
    .filter(([, message]) => message !== undefined)
    .map(([field, message]) => [
      field,
      { type: "server", message },
    ])
  return entries.length > 0
    ? Object.fromEntries(entries) as FieldErrors<T>
    : undefined
}

export function describedBy(name: string, invalid: boolean, hasHint: boolean): string | undefined {
  const ids = [
    invalid && `${name}-error`,
    hasHint && `${name}-hint`,
  ].filter(Boolean)
  return ids.length > 0
    ? ids.join(" ")
    : undefined
}
