import type { IconSvgElement } from "@hugeicons/react"

export type BoardMenuRow = {
  id: string
  label: string
  icon: IconSvgElement
  available: boolean
  view: React.ReactNode
}
