# React Hook Form and Zod for form input

Forms use React Hook Form with a Zod schema through `@hookform/resolvers`. All three are MIT. The browser catches what it can know before a request goes out: an empty field, a malformed email, a new password outside 8 to 128 code points. Errors show inline under each field in our own copy, not in the browser's validation popup.

laneway-api still owns every rule that needs the server: common, breached, and context-word passwords, a recent password, a dead token, a taken email. A form maps those error codes through `src/lib/auth/error-copy.ts` and shows them with `setError`, so a field shows one error at a time whichever side found it.

The auth spec started with no schema library and let the API validate everything. That left each form with its own empty check and the resend form with the browser's popup. Sign-up and the Settings panes have more fields, so this choice sets one pattern before they land.

## Consequences

- A rule Zod repeats from laneway-api, like the password length limits, names its source in a comment. Nothing keeps the two in step.
- Server functions keep taking `FormData` and calling the API. React Hook Form validates, then the form passes its values to the server function through `useActionState`. [ADR 0006](0006-the-browser-calls-laneway-api-directly.md) reverses this.
- Forms don't use `<form action>`. React resets the fields once a form action finishes, and a refused password would wipe what the user typed.
- Sign-in is the one exception, because it has to work before JavaScript loads. Its form keeps `action` for that native post, and `onSubmit` takes over once React runs. React skips a form's action when `onSubmit` calls `preventDefault`, so the fields don't reset. [ADR 0006](0006-the-browser-calls-laneway-api-directly.md) reverses this.
