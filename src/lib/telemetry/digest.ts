/** The hash Next gives a server component error. The server's `RequestFailed` and the browser's report of the same error both carry it. */
export function digestOf(error: unknown): string | undefined {
  return typeof error === "object" && error !== null && "digest" in error && typeof error.digest === "string"
    ? error.digest
    : undefined
}
