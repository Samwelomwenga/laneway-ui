import { createCn } from "cn/engine"
import tables from "@/lib/cn-tables"

export const cn = createCn(tables)

export function focusOnMount(element: HTMLElement | null) {
  element?.focus()
}

export function plural(count: number, noun: string) {
  const suffix = count === 1
    ? ""
    : "s"
  return `${count} ${noun}${suffix}`
}
