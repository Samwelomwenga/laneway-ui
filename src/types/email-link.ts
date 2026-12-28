import type { ProofKind } from "@/types/auth"

export type LinkPhase = "unread" | "missing" | "ready" | "working" | "done" | "dead" | "taken"

export type LinkToken = Readonly<
  | { state: "unread" }
  | { state: "missing" }
  | { state: "present", value: string, opening: number, proof: ProofKind }
>

export type LinkTarget = Readonly<{ label: string, href: string }>
