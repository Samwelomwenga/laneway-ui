# laneway-ui

The web client for Laneway, built with Next.js and TypeScript.

## Local development

Doppler holds the env vars. You need the Doppler CLI and a laneway-api running on port 5062.

```sh
pnpm install
doppler setup --project laneway-ui --config dev
doppler run -- pnpm dev
```

Doppler's `LANEWAY_API_URL` also turns on the rewrite from `/api/v1/*` to laneway-api. Next reads it when `pnpm dev` starts, so restart after changing it.

`LANEWAY_STORAGE_ORIGIN` is the storage host that attachment content redirects to, and the CSP's `img-src` names it. In production it is the Supabase project URL's origin. Against laneway-api's local stack it is `http://127.0.0.1:54421`. An `http://` origin drops `upgrade-insecure-requests` from the CSP, because Chrome would otherwise rewrite the redirect to an `https` URL that nothing serves. The proxy reads it on every request. A server started without it fails at boot and answers every request with a 500, `/api/health` included.

## End-to-end tests

`pnpm test:e2e` runs Playwright against a production build and a real laneway-api. `compose.e2e.yaml` starts the API, its migrations, and Postgres. It needs no Doppler.

```sh
export LANEWAY_API_IMAGE=ghcr.io/samwelomwenga/laneway-api@sha256:<digest from ci.yml>
docker compose -f compose.e2e.yaml up -d
pnpm exec playwright install chromium
pnpm test:e2e
docker compose -f compose.e2e.yaml down
```

laneway-api publishes its image for arm64 only. On an x64 machine, build the tag that `ci.yml` names next to the digest, and point `LANEWAY_API_IMAGE` at it:

```sh
tag=<tag from ci.yml>
git -C ../laneway-api archive -o /tmp/laneway-api.tar "$tag"
docker build -t "laneway-api:$tag" - < /tmp/laneway-api.tar
export LANEWAY_API_IMAGE="laneway-api:$tag"
```

The stack takes ports 3000, 8080, and 55432. Postgres keeps its data in memory, so `down` wipes it.

## CI

Every PR to `main` runs checks on GitHub Actions, and the `main` ruleset blocks a red PR from merging. See [docs/ci.md](docs/ci.md) for each check and [docs/runbooks/repo-setup.md](docs/runbooks/repo-setup.md) for the settings and rulesets.
