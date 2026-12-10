# CASL abilities from laneway-api

laneway-api works out what each caller may do and sends it from `GET /boards/{id}/abilities` and `GET /workspaces/{id}/abilities` as `{ role, rules }`. The rules are CASL raw rules. The UI hands them to `createMongoAbility` through `toAbility` in `src/lib/abilities.ts`, and checks each control with `ability.can(action, subject)`. It never adds, renames, or filters a rule. A refused action arrives as an inverted rule whose `reason` is the API's 403 message, and the UI shows that `reason` where a missing control needs explaining. `@casl/ability` is MIT.

The API's 403s stay the authority. The rules only decide which controls to show.

We rejected two other designs. Hand-written role checks in the UI, like the `mayEditBoard` that board-data shipped, copy laneway-api's rules and drift from them. Rebuilding the rules in the UI from the board's `viewer` facts has the same problem with more code, and `viewer` couldn't say whether an observer may comment. laneway-api [ADR 0007](https://github.com/Samwelomwenga/laneway-api/blob/main/docs/adr/0007-hand-written-authorization-in-services.md) is the server side of this choice.

## Consequences

- The UI names follow the API's word. `Abilities`, `boardAbilityKeys`, and `useBoardAbility`, not "permissions".
- The board route waits on the board read and its abilities. The two requests start together.
- A condition names a wire field as the API sends it, such as `user.id` on a board member. The UI checks a wire-shaped object through CASL's `subject()` helper.
- Any 403 on a write invalidates the board abilities in the shared `MutationCache`, so a stale role hides its controls after one refusal.
- `@casl/react` stays out. Components get callbacks and never import CASL. A missing callback hides its control.
