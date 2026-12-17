# The browser calls laneway-api directly

The browser calls `/api/v1/*` on the same origin for every read and write, auth included. In production the Cloudflare tunnel sends those paths to laneway-api, and Next never sees them. laneway-api sets both auth cookies as `HttpOnly` `__Host-` cookies, so JavaScript never reads a token. [laneway-api ADR 0016](https://github.com/Samwelomwenga/laneway-api/blob/main/docs/adr/0016-browsers-call-the-api-directly-with-httponly-cookies.md) holds the cookie and CSRF contract.

The Next BFF is gone. That was the code that copied laneway-api's cookies onto Next responses, refresh in proxy, the `/data/*` routes, and the server functions. A 401 now makes the browser client refresh and retry once, with a Web Lock so tabs share one refresh. TanStack Query holds reads and writes. Its layout follows ChalkApp-UI: one resource module per API area under `src/lib/api/`, query keys and the client under `src/lib/queries/`, and hooks under `src/hooks/`.

## Consequences

- Server components never call the API. The user menu's profile query is the session check, and no page waits for it.
- Proxy only checks whether the refresh cookie is there and non-empty. It never reads a value, calls the API, or sets a cookie. It also sets the `Content-Security-Policy` header, because `next build` would bake one from `headers()` with the build's storage origin.
- Sign-in needs JavaScript. A submit before hydration posts the form back to its own page, which doesn't sign anyone in. Every form with a password field sets `method="post"`, so that submit can't put the password in the URL.
- The `/api/v1/*` rewrite in `next.config.ts` stands in for the tunnel in dev and E2E. `next build` and `next dev` add it only if `LANEWAY_API_URL` is set at startup. A production build never sets it, so it has no rewrite.
- `Referrer-Policy: same-origin` stays because it keeps a real `Origin` on every write, which laneway-api's `CsrfCheck` reads.
- This reverses two consequences of ADR 0005. Forms no longer pass values to server functions, and sign-in no longer keeps a native post.
