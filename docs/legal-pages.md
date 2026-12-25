# Legal pages

`/terms` and `/privacy` show the newest version in `src/lib/legal/terms.ts` and `src/lib/legal/privacy.ts`. Its effective date names each version. The newest date must equal laneway-api's `LegalVersions.Terms` or `LegalVersions.PrivacyPolicy`. Sign-up sends the terms date. The API rejects any other with `staleTerms`, and the form answers by reloading the page.

`e2e/legal.spec.ts` signs up with the UI's terms date and reads the acceptance row back. It fails when either date differs from the API that `LANEWAY_API_IMAGE` pins.

## Cutting a new version

1. Add the new version at the top of `versions`, with its effective date. The older one stays, readable at `/terms/<date>` or `/privacy/<date>`, and the page lists it under "Earlier versions".
2. For terms, write the `whatChanged` list. The accept screen shows it to everyone who accepted an older version. Leave it empty only for the first version.
3. Ship the UI release on the effective date, with the laneway-api release that bumps `LegalVersions`. Until both are out, every sign-up attempt reloads the page and loses what the user typed.
4. Move `LANEWAY_API_IMAGE` in `ci.yml` to that API release in the same PR.

Only a material change gets a new terms version: new duties, a new processor, or a changed liability or governing-law clause. A privacy policy change never blocks anyone. Some changes need a new privacy version: a new processor, a new transfer, or longer retention. Each of those also gets a service email on or before its effective date.
