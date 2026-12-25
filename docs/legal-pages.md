# Legal pages

`/terms` and `/privacy` show the newest version in `src/lib/legal/terms.ts` and `src/lib/legal/privacy.ts`. Its effective date names each version. The newest date must equal laneway-api's `LegalVersions.Terms` or `LegalVersions.PrivacyPolicy`. Sign-up sends the terms date. The API rejects any other with `staleTerms`, and the form answers by reloading the page.

A signed-in user whose latest acceptance is older gets `403 termsNotAccepted` from almost every route. The API client closes the terms gate on that code, wherever it arrives, and `TermsGate` in the signed-in layout swaps the app for the accept screen. Accepting opens the gate again. `SessionWatch` also opens it each time the signed-in layout appears, so one user never sees the gate another left closed. The screen sends the version it shows, and reloads the page on `staleTerms`. The 403 names the current version in `termsVersion`. A tab built with a different one asks for a reload instead of showing the wrong terms.

The 403 also carries `acceptedTermsVersion`, the version the user accepted last. laneway-api v0.2.0 leaves it out. Without it the screen names only the new date, and lists only the newest version's changes.

`e2e/legal.spec.ts` signs up with the UI's terms date and reads the acceptance row back. It fails when either date differs from the API that `LANEWAY_API_IMAGE` pins.

## Cutting a new version

1. Add the new version at the top of `versions`, with its effective date. The older one stays, readable at `/terms/<date>` or `/privacy/<date>`, and the page lists it under "Earlier versions".
2. For terms, write the `whatChanged` list. The accept screen shows a user the lists of every version newer than the one they accepted. Leave it empty only for the first version.
3. Ship the UI release on the effective date, with the laneway-api release that bumps `LegalVersions`. Until both are out, every sign-up attempt reloads the page and loses what the user typed.
4. Move `LANEWAY_API_IMAGE` in `ci.yml` to that API release in the same PR. Before the second terms version, that release must send `acceptedTermsVersion`.

Only a material change gets a new terms version: new duties, a new processor, or a changed liability or governing-law clause. A privacy policy change never blocks anyone. Some changes need a new privacy version: a new processor, a new transfer, or longer retention. Each of those also gets a service email on or before its effective date.
