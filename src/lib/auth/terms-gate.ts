import type { TermsNotAccepted } from "@/types/api/terms"

let closedGate: TermsNotAccepted | null = null

const listeners = new Set<() => void>()

function setGate(next: TermsNotAccepted | null): void {
  closedGate = next
  listeners.forEach(notify => notify())
}

export function closeTermsGate(refusal: TermsNotAccepted): void {
  setGate(refusal)
}

export function openTermsGate(): void {
  setGate(null)
}

export function readTermsGate(): TermsNotAccepted | null {
  return closedGate
}

export function subscribeToTermsGate(onChange: () => void): () => void {
  listeners.add(onChange)
  return () => listeners.delete(onChange)
}
