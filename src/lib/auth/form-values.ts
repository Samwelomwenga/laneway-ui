export function describedBy(name: string, invalid: boolean, hasHint: boolean): string | undefined {
  const ids = [
    invalid && `${name}-error`,
    hasHint && `${name}-hint`,
  ].filter(Boolean)
  return ids.length > 0
    ? ids.join(" ")
    : undefined
}
