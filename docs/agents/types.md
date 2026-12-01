# Types

Shared types live in `src/types/`. A type goes there when laneway-api sends or accepts it, or when more than one file uses it.

## `src/types/api/`

Every type laneway-api sends or accepts goes here, however many files use it.

- One file per laneway-api feature folder, named after it in kebab-case and singular, such as `auth.ts` and `user.ts`.
- Error types from laneway-api's `Shared/` folder, like `ApiFieldError`, go in `errors.ts`.
- Add a file only when a type needs it.
- Write the types by hand. Generating them from laneway-api's OpenAPI document waits until the board endpoints land.
- Don't add a comment that names the DTO or the endpoint. A comment on a field that says why it looks odd stays, like the one on `Profile.pendingEmail`.

## `src/types/<domain>.ts`

An exported UI type that more than one file uses goes in a domain file directly under `src/types/`, such as `auth.ts` or `email-link.ts`. There's no `ui/` folder.

When a type moves here, its file-local helper types move with it and stay unexported. A helper the old file still uses stays there.

## What stays out

- A type derived from a runtime value stays next to that value. That covers `z.infer`, `ReturnType`, `typeof X[number]` and `keyof typeof`. `SignUpValues` and `SignOutReason` are two examples.
- File-local types and component `Props`.
- An exported type that only one file imports, like `RequestOptions`.
- The board domain, until the board endpoints land.

## Rules

- `src/types/` uses `import type` only. It never imports a value.
- No `index.ts` barrels. Imports name the file, like `@/types/api/auth`.
- `eslint.config.ts` enforces the first rule. Its `src/types/**` block lets `@/lib/*`, `@/components/*`, `@/hooks/*` and `@/app/*` in only through `import type`.
