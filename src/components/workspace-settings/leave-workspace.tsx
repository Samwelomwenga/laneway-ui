"use client"

import type { WorkspaceMemberWrite } from "@/types/people"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { RefusalLines } from "@/components/workspace-settings/refusal-lines"

export function LeaveWorkspace({ onLeave }: Readonly<{ onLeave: () => WorkspaceMemberWrite }>) {
  const [pending, setPending] = useState(false)
  const [refusals, setRefusals] = useState<string[]>([])

  async function leave() {
    setPending(true)
    setRefusals([])
    const result = await onLeave()
    setPending(false)
    if (result.status === "refused")
      setRefusals(result.messages)
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <Button variant="destructive" disabled={pending} onClick={() => void leave()}>
        {pending ? "Leaving…" : "Leave workspace"}
      </Button>
      <RefusalLines messages={refusals} />
    </div>
  )
}
