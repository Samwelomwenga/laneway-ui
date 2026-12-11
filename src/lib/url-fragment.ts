export function fragmentParam(name: string): string | null {
  const value = new URLSearchParams(location.hash.slice(1)).get(name)
  return value === ""
    ? null
    : value
}
