"use client"

import { parseAsString, useQueryState } from "nuqs"

export function usePanelParam() {
  const [panel, setPanel] = useQueryState("panel", parseAsString)
  return {
    panel,
    setPanel: (next: string | null) => void setPanel(next),
  }
}
