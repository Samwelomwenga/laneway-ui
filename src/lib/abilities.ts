import type { ForcedSubject, MongoAbility } from "@casl/ability"
import type { AbilityAction, AbilityRule, AbilitySubject } from "@/types/api/membership"
import { createMongoAbility } from "@casl/ability"

export type AppAbility = MongoAbility<[AbilityAction, AbilitySubject | ForcedSubject<AbilitySubject>]>

export function toAbility(rules: AbilityRule[]): AppAbility {
  return createMongoAbility<AppAbility>(rules)
}
