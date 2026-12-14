import type { AppAbility } from "@/lib/abilities"
import type { DestinationAccess } from "@/types/copies"

export function destinationAccess(ability: AppAbility | undefined, error: Error | null, subject: "List" | "Board"): DestinationAccess {
  if (error !== null)
    return { state: "unknown" }
  if (ability === undefined)
    return { state: "checking" }
  return ability.can("create", subject)
    ? { state: "allowed" }
    : { state: "denied", reason: ability.relevantRuleFor("create", subject)?.reason }
}
