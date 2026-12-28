# CI

Every PR to `main` runs the checks below on GitHub Actions. `ci.yml` holds all of them except `PR title`, which has its own workflow because it reruns when the title changes. The `main` ruleset requires two checks: `CI` and `PR title`. `CI` goes green only when every other check in `ci.yml` passed or was allowed to skip.

Each section is headed with the check name GitHub shows on the PR. The last four sections cover the workflows that run outside a PR: [main.yml](#mainyml) after a merge, [release.yml](#releaseyml) on a tag, [deploy.yml](#deployyml) on a release or a dispatch, and [rescan.yml](#rescanyml) on a schedule.

## `changes`

Runs `dorny/paths-filter` and decides whether the PR is docs-only. A PR is docs-only when every changed file matches `**/*.md`, `docs/**`, `.agents/**`, `.claude/**` or `skills-lock.json`. On a docs-only PR, the jobs listed in `allowed-skips` skip. `changes` itself never skips, and if it fails, `CI` goes red.

To fix a red run, re-run it. If the filter itself errored, check the patterns under `filters` in `ci.yml`.

## `Lint`

Runs `pnpm lint`, which is ESLint with `--max-warnings 0`. The config sets `formatters: true`, so lint formats code too and there is no separate format check. It includes `eslint-plugin-sonarjs` and a rule that rejects any `process.env.NEXT_PUBLIC_*` name containing `SECRET`, `TOKEN`, `PASSWORD` or `PRIVATE`, because Next inlines those values into the client bundle.

To fix a red run, run `pnpm lint:fix`, fix what it leaves, and push.

## `Typecheck`

Runs `pnpm typecheck`, which is `next typegen` then `tsc --noEmit`.

To fix a red run, run `pnpm typecheck` locally and fix the errors.

## `Knip`

Runs `pnpm knip` to find unused files, exports and dependencies. The `pre-push` hook runs it too, but `git push --no-verify` skips the hook, so CI runs it again.

To fix a red run, delete what Knip reports as unused. If Knip is wrong, add an entry to `knip.json`.

## `Build`

Runs `pnpm build`. It restores and saves `.next/cache`, keyed on the lockfile plus `src/**`, `next.config.*` and `tsconfig.json`. A PR saves its cache in its own `refs/pull/N/merge` scope, so it never overwrites `main`'s.

To fix a red run, run `pnpm build` locally and fix the error.

## `Unit`

Runs `pnpm test`, which is `vitest run` with no extra arguments. It skips on docs-only PRs. Tests sit next to the file they test as `*.test.ts`.

A run that finds zero tests exits non-zero. Keep it that way. Do not add `--passWithNoTests` or anything like it.

To fix a red run, run `pnpm test` locally and fix the failing test or the code it caught.

## `E2E`

Runs `pnpm test:e2e`, which is Playwright on Chromium against `next build` plus `next start`. Tests live in `e2e/` as `*.spec.ts`. It skips on docs-only PRs.

The job runs on `ubuntu-24.04-arm`, because laneway-api publishes its image for arm64 only. `LANEWAY_API_IMAGE` in `ci.yml` pins that image by digest. The job runs `gh attestation verify` on it, then starts `compose.e2e.yaml`: Postgres 18, the image's migration bundle, then the API on the host network. The README's [End-to-end tests](../README.md#end-to-end-tests) section runs the same file on a laptop.

The API trusts `127.0.0.1` as a proxy, and each test gets its own rate-limit buckets from its own address. Each test sends that address as `X-Forwarded-For`. Every API call comes from the browser through the `/api/v1/*` rewrite, which passes the header through, and the API counts by its rightmost entry. `api.brevo.com` points at `127.0.0.1` inside the API container. Every email send then fails and retries, and the tests read the token from `"Deliveries"."Secret"`. `accounts.google.com` points there too, so the API can't start a Google flow. `e2e/google.ts` stubs the Google routes instead. A shared fixture fails every test that logs a Content-Security-Policy violation.

To fix a red run, download the `playwright-report` artifact from the run. It holds the HTML report and a trace for each failed test. Open a trace with `pnpm exec playwright show-trace`. Or start the stack locally and run `pnpm test:e2e`.

To move to a newer API, take the digest from that laneway-api release's notes. Put it in `LANEWAY_API_IMAGE` and the release's tag in the comment above it, in the PR that needs it.

`playwright install --with-deps` installs Chromium's system libraries with apt. Ubuntu's arm64 mirrors serve over plain HTTP, so this job allows `ports.ubuntu.com:80` and `azure.ports.ubuntu.com:80`. apt checks the package signatures. They are the only port-80 hosts in `ci.yml`.

## `Image build / Build and scan`

Builds the UI's container image and scans it with Trivy. It skips on docs-only PRs. GitHub names a check from a reusable workflow `<caller job> / <called job>`, so it reports as `Image build / Build and scan`.

The `Image build` job in `ci.yml` has no steps of its own. It calls `.github/workflows/image.yml` with push and attest off, so nothing leaves the runner. `image.yml` declares no permissions, and its job takes what the caller grants. `Image build` grants `contents: read` and `security-events: write`. A `packages: write` in `image.yml` would make every PR grant it, and a fork PR can't.

The workflow builds the `Dockerfile` for `linux/arm64`, the production VM's platform, on a native arm64 runner. Buildx caches the build stage's layers in the Actions cache. The `version` input becomes the build arg `NEXT_DEPLOYMENT_ID`, with each dot turned into a hyphen. Next allows only letters, digits, hyphens and underscores in a deployment id, so `0.1.0` builds as `0-1-0`. A PR passes `sha-<short>`, which the `changes` job works out from the PR's head commit.

Trivy then scans the image twice, for vulnerabilities and secrets:

- The first run sends every high or critical finding to code scanning under `trivy-image`. It never fails.
- The second run is the gate. It fails on a high or critical finding that has a fix. A finding with no fix doesn't block, because nothing in this repo can fix it, but it still shows in code scanning.

Read the findings in the PR's annotations or the Security tab. The log shows only the gate's result and the digest.

The job runs harden-runner in `audit` mode, not `block`. The Docker build reaches the npm registry and Google Fonts, Trivy downloads its database, and the list of hosts behind them moves.

To run it locally:

```sh
docker build --build-arg NEXT_DEPLOYMENT_ID=sha-local -t laneway-ui:scan .
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy image --scanners vuln,secret --severity HIGH,CRITICAL --ignore-unfixed laneway-ui:scan
```

To fix a red run:

- The build failed. The log names the Dockerfile step. A failed `pnpm build` fails the same way `Build` does.
- A vulnerable npm package in the app. Bump it, the same way as for `Audit`.
- A vulnerable Debian package. The runtime stage runs `apt-get upgrade`, because the Node image ships Debian packages that already have fixes. The build never caches the runtime stage, so a rerun picks up a fix once Debian publishes it.
- A vulnerable Node binary in the base image. Dependabot bumps the digest each Monday. It sends no security updates for Docker images, so for an urgent fix, look up the new digest with `docker buildx imagetools inspect node:26-bookworm-slim` and edit the `base` stage's `FROM` line.
- A secret in the image. Treat it like a gitleaks finding in `Secret scan`. Rotate it, and check that `.dockerignore` keeps the file out of the build context.

The repo has no `.trivyignore`. A fixable finding gets fixed.

## `Clean tree`

Runs `pnpm install` and `next typegen`, then fails if `git status --porcelain` prints anything, untracked files included. On failure it prints the status and diff.

It exists because a frozen install deletes stale `minimumReleaseAgeExclude` entries from `pnpm-workspace.yaml` and still exits 0. An entry is stale once its version is no longer in the lockfile. Age doesn't matter. Left on `main`, a stale entry is a release-age bypass.

To fix a red run, run `pnpm install` on the branch, commit the changes, and push. That includes the case where it removed a stale exclude entry.

`minimumReleaseAge: 1440` makes pnpm wait a day before it installs a new package version. For an urgent advisory whose fix is younger than a day, add `<package>@<version>` to `minimumReleaseAgeExclude` in `pnpm-workspace.yaml`, run `pnpm install`, and push both changes. pnpm keeps the entry while that version stays in the lockfile. When a later bump moves off it, the install prunes the entry, and `Clean tree` asks for that change to be committed.

## `Secret scan`

Downloads the pinned gitleaks CLI, checks its SHA-256, and runs `gitleaks git --log-opts=origin/main..HEAD` with `.gitleaks.toml`. That covers every commit on the PR. A second step fails if any `.env*` file other than `.env.example` is tracked.

To fix a red run, rotate the secret first. It is already on GitHub. Then rewrite the branch to drop it and force-push. For a tracked `.env` file, `git rm --cached` it.

To accept a false positive, add an `[[allowlists]]` table to `.gitleaks.toml` with a comment above it saying why it's safe. gitleaks refuses to load a table with no `commits`, `paths`, `regexes` or `stopwords`, so don't commit an empty one. Never use an inline `gitleaks:allow`.

To bump gitleaks, change `GITLEAKS_VERSION` and `GITLEAKS_SHA256` together. The hash comes from that release's `checksums.txt` for `linux_x64`.

## `CodeQL`

Runs CodeQL for `javascript-typescript` with `build-mode: none` and the `security-extended` queries, and uploads the results under the category `/language:javascript-typescript`. `main.yml` uses the same category, so PRs compare against `main`'s baseline.

The job stays green when it finds something. The ruleset's code scanning rule blocks the merge instead. A red `CodeQL` job means the analysis or the upload failed.

To fix a red run, read the failed step's log. A blocked host shows as a failed step. See [Runner hardening](#runner-hardening).

To accept a false positive, dismiss the alert in the code scanning UI with GitHub's reason and a comment. Exclude a rule in config only when it is noisy across the repo.

Keep the category string as it is. Changing it splits the baseline.

## `zizmor`

Runs `zizmorcore/zizmor-action` over the workflow files and fails on any finding.

To fix a red run, read the annotation on the workflow line and fix what it names.

To accept a false positive, add `# zizmor: ignore[<rule>] <reason>` on the line.

## `Audit`

Runs `pnpm audit --audit-level high` over the whole lockfile, dev dependencies included, because dev tools run in CI with the repo token. It runs straight after pnpm setup with no install. A registry outage fails it.

To fix a red run, upgrade the package. If an upgrade can't reach a fixed version, add a pnpm `overrides` entry in `pnpm-workspace.yaml` with a comment naming its removal condition.

The `tinypool: 2.1.2` override is one of these. `eslint-plugin-format` pins oxfmt 0.35.0, which pins a vulnerable `tinypool`. Remove the override once `eslint-plugin-format` allows oxfmt 0.68.0 or later.

To accept a false positive, add the GHSA id to `audit.ignore` in `pnpm-workspace.yaml` by hand, with `# <reason>. Revisit YYYY-MM-DD.` above it. Never run `pnpm audit --ignore`, because it rewrites the file and deletes the comments. The PR that adds the first entry also adds a script that fails CI on a past revisit date. `audit.ignorePrune: true` drops entries whose advisory is gone.

## `Dependency review`

Runs `actions/dependency-review-action` on licenses only. `Audit` owns advisories. The allowed licenses are in `allow-licenses` in `ci.yml`.

To fix a red run, replace the dependency, or confirm its license is fine and allow it.

To accept a false positive, add the package's purl to `allow-dependencies-licenses` with a reason comment. The list already holds the 14 sharp libvips packages and the two sonarjs packages. All are LGPL. The app neither links nor ships sharp's libvips, and sonarjs only runs in ESLint.

## `PR title`

Pipes the PR title into `pnpm exec commitlint` with the repo's `commitlint.config.ts`. The squash merge uses the PR title as the commit message, so it has to pass the same rules as a commit.

To fix a red run, edit the title. The check reruns on the edit, with no new push.

## `CI`

Runs `re-actors/alls-green` over every job in `ci.yml`. It is green when every job passed, or skipped on a docs-only PR. On a code PR, a skip turns it red.

To fix a red run, fix the job it names.

A new job goes in three places in `ci.yml`: `CI`'s `needs`, `notify`'s `needs`, and `allowed-skips` if it skips on docs-only PRs. A job left out of `CI`'s `needs` doesn't gate the merge. A job left out of `notify`'s fails without an alert.

## `notify / Send`

Sends a Telegram alert when a job in `ci.yml` fails on a PR from this repo. It calls `telegram-alert.yml`. It is never a required check. Doppler syncs both secrets to Actions secrets and Dependabot secrets, so Dependabot PRs alert too. When a secret is missing, it logs `Telegram secrets missing, failure alert not sent` as a warning and stays green.

A new job in `ci.yml` goes in `notify`'s `needs` as well as `CI`'s. Without it, the job fails without an alert.

To fix a red run, or a missing-secrets warning, check the Doppler syncs for `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`. The [Secrets](runbooks/repo-setup.md#secrets) section of the repo-setup runbook has the steps.

## `main.yml`

Runs on every push to `main`. `CodeQL` sets the baseline that PRs compare against, with the same category as the PR job. `Warm cache` runs `pnpm install` and `pnpm build` to save the pnpm store and `.next/cache` where PRs can read them. It also uploads the build's browser source maps as `source-maps-<sha>`, kept 90 days, for `pnpm resolve-frame`. The build moves them out of `.next/static`, so the app never serves them. A failure sends a Telegram alert. No other check reruns here.

[release.yml](#releaseyml) refuses a commit whose `main.yml` run isn't green. To release a commit whose run was cancelled, rerun that run from the Actions tab first.

## `release.yml`

Pushing a `vX.Y.Z` tag runs `.github/workflows/release.yml`, the `Release` workflow. Nothing else releases. A merge doesn't, and the workflow has no `workflow_dispatch`. The `release-tags` ruleset lets only the repo admin create a `v*` tag, as [the repo-setup runbook](runbooks/repo-setup.md#rulesets) says.

Versions are plain SemVer from `v0.1.0`, with no prerelease tags and no stated meaning for a major bump.

To cut a release, tag a commit on `main` whose `main.yml` run is green, and push the tag:

```sh
git tag v0.1.0 <sha>
git push origin v0.1.0
```

The workflow has five jobs.

1. `Guards` fails unless the tag is exactly `vX.Y.Z`, `git merge-base --is-ancestor` finds the commit on `main`, and a `main.yml` run on that commit concluded `success`. It never waits. A missing, running or red run fails the release at once. `main.yml` runs no tests, but the `main` ruleset requires `CI` on every PR, so every commit on `main` already passed the suite.
2. `Image` calls [image.yml](#image-build--build-and-scan) with push and attest on, and the version without its `v`. The image gets the same build and Trivy gate as on a PR, with the version as `NEXT_DEPLOYMENT_ID`, dots as hyphens. Then it goes to `ghcr.io/samwelomwenga/laneway-ui` as `0.1.0` and `sha-<short>`, never `latest`. `actions/attest` writes SLSA provenance for the pushed digest, and a second call attaches a CycloneDX SBOM that Trivy makes from the same image. A pushed build skips the Actions cache, so no layer a PR saved ends up in a published image.
3. `GitHub release` creates a release on the tag with GitHub's generated notes. The body names the image as `ghcr.io/samwelomwenga/laneway-ui@sha256:...`. The deploy and the rescan read that digest from the release body and nothing else.
4. `Deploy` calls [deploy.yml](#deployyml) with the tag.
5. `notify` sends `Laneway UI release failed` to Telegram when any job before `Deploy` fails. A failed deploy sends its own alert.

The release job grants `packages`, `id-token` and `attestations` write to `image.yml` on top of what `Image build` grants on a PR. There is no environment gate on the build. Only the admin can push the tag, and the build holds no secrets. Releases share the concurrency group `release` with `cancel-in-progress: false`, so a running release is never cut short.

A tag is never moved or reused. A failed release burns its number, and the fix ships under the next one. What a failure leaves behind depends on where it stopped:

- `Guards` failed. Nothing was built.
- The Trivy gate failed. Nothing was pushed.
- Attest failed. The image is on GHCR with no attestation. The deploy verifies the attestation before it pulls, so it refuses this image.
- `GitHub release` failed. The image is on GHCR with its attestations, but no release names it, so the deploy never sees it.
- `Deploy` failed. The release is complete, and [deploy.yml](#deployyml) says what the VM runs.

The first release's deploy fails, and that is expected. Until the VM replace in laneway-api, the VM has no `laneway-ui-deploy`. After it, the GHCR package stays private until someone makes it public, as [the repo-setup runbook](runbooks/repo-setup.md#ghcr-package) says. Both failures stop before the swap. Don't push an image by hand to get around it, since that image would skip the Trivy gate and the attestation.

To check a release's image by hand:

```sh
gh attestation verify oci://ghcr.io/samwelomwenga/laneway-ui@sha256:<digest> \
  -R Samwelomwenga/laneway-ui \
  --signer-workflow Samwelomwenga/laneway-ui/.github/workflows/image.yml
```

The signer is `image.yml`, not `release.yml`, because `image.yml` is the reusable workflow that built and attested the image.

To fix a red run:

- `Check the tag name` failed. The tag isn't `vX.Y.Z`. Tag the commit again with a valid name.
- `Check the commit is on main` failed. The tag points at a branch commit. Merge the change first, then tag the merge commit on `main` with the next version.
- `Check main.yml passed on the commit` failed. Open the commit's `main.yml` run. Wait for it if it was still going, rerun it if it was cancelled, or fix `main` in a PR if it was red. Then tag with the next version.
- The image job failed. Fix it like a red [Image build / Build and scan](#image-build--build-and-scan), in a PR, then tag with the next version. A push or attest failure is usually a missing permission on the `Image` job.
- `GitHub release` failed. The image is on GHCR already. Tag with the next version rather than writing the release by hand, so every release goes through the same steps.

## `deploy.yml`

`.github/workflows/deploy.yml`, the `Deploy` workflow, puts a release on the VM. [release.yml](#releaseyml) calls it after every release. To deploy or roll back by hand, open Actions, `Deploy`, Run workflow, keep `main` as the branch, and enter the tag. A dispatch from any other branch fails at once. Rolling back is a deploy of the older tag.

```sh
gh workflow run deploy.yml --ref main -f tag=v0.1.0
```

The job runs in the `production` environment, which allows `main` and `v*` tags and has no reviewer. Its three variables live on that environment, not on the repo. It shares the concurrency group `deploy` with `cancel-in-progress: false`, so a second UI deploy waits for the first. An API deploy runs from laneway-api, and the lock on the VM keeps the two apart. The job stops after 20 minutes, which leaves room for the script's 900 s wait on that lock.

1. `Read the release` fails unless the tag is `vX.Y.Z` and has a release. It takes the `ghcr.io/samwelomwenga/laneway-ui@sha256:...` digest from the release body.
2. `Verify the attestation` runs `gh attestation verify` on that digest with `--signer-workflow` set to `image.yml` and `--source-ref` set to the tag. An image built anywhere else, or from another tag, fails here.
3. The Tailscale action joins the tailnet as an ephemeral `tag:ci` node through workload identity federation. It reads `TS_DEPLOY_CLIENT_ID` and `TS_DEPLOY_AUDIENCE`, and pings `VM_TAILNET_IP` until the VM answers. The credential is the UI's own, so a leak in laneway-api can't open the UI's deploys, or the other way round.
4. `Run laneway-ui-deploy` runs `sudo /usr/local/bin/laneway-ui-deploy` with the digest over Tailscale SSH as `deploy`. The script's exit code is the step's result. The job sets `shell: bash`, which adds `pipefail`, so the `tee` that copies the log can't hide the exit code.
5. `Probe the site` runs only after the script exits 0. It fetches `https://laneway-app.samwelomwenga.com/api/health` through Cloudflare and the tunnel, with five retries six seconds apart, and fails unless the answer is a 200 with body `ok`. A failed probe never rolls back. The container passed its own healthcheck on the VM, so the fault is in the tunnel route or a Cloudflare rule.

The log shows only the script's status lines: `step=`, any `error=` or `warning=`, and last, `result=<value>`. Docker output stays in the VM's journal under `laneway-ui-deploy-output`.

A failure sends one Telegram alert, `Laneway UI deploy of <tag> failed, result=<value>`. A success sends nothing. The GitHub release and the environment's deployment history record it instead.

Harden-runner blocks every host but GitHub, GHCR, Tailscale, the attestation trust roots, and `laneway-app.samwelomwenga.com` for the probe. `tmaproduction.blob.core.windows.net` is GitHub's attestation store. `tuf-repo.github.com` and `tuf-repo-cdn.sigstore.dev` give `gh attestation verify` its trust roots. Tailscale gets `*.tailscale.com:443`, plus `controlplane.tailscale.com:80`, which its client also calls. SSH goes to `VM_TAILNET_IP` on port 22. Block mode refuses UDP, so the runner reaches the VM through a Tailscale DERP relay over TCP 443.

To fix a red run, read the `result=` value:

- `deployed` never fails the job.
- `probe-failed`. The VM swapped the container and its healthcheck passed, but the runner's probe didn't get `ok`. The new release is serving on the VM. A 403 or a challenge page means a Cloudflare bot or WAF rule blocked the runner's IP. A 502 or 530 means the tunnel can't reach `ui:3000`. Check tunnel `Laneway-API`'s routes against laneway-api's `docs/runbooks/cloudflare.md`. Dispatch the same tag again once it's fixed.
- `rolled-back`, exit 20. The new image failed its healthcheck, and the previous digest is serving again. Read `journalctl -t laneway-ui-deploy-output -b` on the VM. A missing `LANEWAY_STORAGE_ORIGIN` stops the server at boot, so check Doppler `laneway-ui` `prd` first. Fix it and release again.
- `secrets-failed`, exit 11. `laneway-secrets ui` couldn't read Doppler. Nothing changed. Check the `laneway-ui-doppler-token` service token's expiry.
- `rollback-failed`, exit 30. The previous digest failed too, or there was none, as on the first deploy. A redeploy of the same digest after a bad Doppler change also ends here. The UI is down. Fix Doppler or the image, then deploy again. Go in over Tailscale SSH and read both journal tags if the cause isn't clear.
- `failed`, exit 1. The script stopped before the swap, on a bad digest, a held lock, a pull, or `error=api-not-deployed` on a VM where the API has never deployed. The `error=` line above it names which. The old release still serves. A pull that answers `unauthorized` means the GHCR package is still private.
- `unknown`. The job failed before the script printed anything. A red `Read the release` or `Verify the attestation` means the tag or its image is wrong. A red Tailscale step means the `laneway-ui-deploy` credential, its tag, or the tailnet policy changed. A 403 from the token exchange means the credential's subject no longer matches the job's token. A ping that times out means the VM is down or its tailnet IP moved, so update `VM_TAILNET_IP`. A `command not found` from SSH means the VM has no `laneway-ui-deploy` yet, as on the first release.
- A connection was blocked. Harden-runner names the host in the job's annotations. Add it to `allowed-endpoints` in `deploy.yml` if Tailscale, GitHub or Sigstore owns it. A ping that times out with no host named can mean a DERP relay's address was blocked, since Tailscale may dial a relay by IP with no DNS lookup for the wildcard to match.

## `rescan.yml`

Every Monday at 06:00 UTC, `.github/workflows/rescan.yml` scans the image in the latest GitHub release again, so a CVE published after the release still reaches you. It reads the digest from the release body, never from a tag or a GHCR listing, so it scans exactly what the deploy runs. It pulls that digest from GHCR and never rebuilds.

The scan matches the gate in `image.yml`. Trivy runs twice with its vulnerability and secret scanners. The first run reports every high or critical finding to code scanning under `trivy-image`. The second fails on any high or critical finding with a fix. The log shows only the tag, the digest and whether the gate passed. A failed run alerts as `Laneway UI release rescan failed`.

Harden-runner blocks every host but GitHub, GHCR, and where Trivy gets its binary and its vulnerability DB. Trivy's DB cache is off, so the run downloads the DB each week and the Actions cache hosts stay off the list.

To run it now, open Actions, `Rescan`, and use Run workflow.

GitHub turns off scheduled workflows in a public repo after 60 days with no commits. After 60 days with no commit on `main`, GitHub turns off the schedule and tells you only by email. Turn it back on from the Actions tab, or push a commit.

To fix a red run:

- The gate failed. A fixable finding showed up in the released image. Read it in the Security tab under `trivy-image`, and fix it the way [Image build / Build and scan](#image-build--build-and-scan) says. A base image fix usually means merging Dependabot's `docker` PR. Then tag a new release. The next rescan reads the new release and goes green.
- `Read the latest release` failed with `names no image digest`. The latest release has no `ghcr.io/...@sha256:...` line, so `release.yml` didn't write it. Delete it, or tag a new release.
- The pull failed. Check that the package is still public.
- A connection was blocked. Harden-runner names the host. Add it to `allowed-endpoints` if it belongs to GitHub, GHCR or Trivy.

## Dependabot

`.github/dependabot.yml` opens weekly update PRs on Monday for npm packages, actions and the Node base image in the `Dockerfile`, after a 7-day cooldown. It groups updates: `actions`, `next`, `react`, `tailwind`, and `dev-tooling` for the minor and patch updates of every other dev dependency. Majors outside a group get a PR each. Majors of `@types/node` and `typescript` are ignored.

Nothing auto-merges. pnpm upgrades and Node majors stay manual. The `docker` entry moves the base image digest within `node:26-bookworm-slim` and ignores Node majors.

A Dependabot PR can fail `Clean tree` when its install prunes a stale exclude entry. Fix it like any other `Clean tree` failure.

## Local hooks

`pre-push` runs `pnpm lint`, `pnpm typecheck` and `pnpm knip`, the tracked-`.env` check, and gitleaks over `origin/main..HEAD`. When gitleaks isn't installed it prints a warning and skips the scan. Install it with `brew install gitleaks` or `dnf install gitleaks`, or download it from https://github.com/gitleaks/gitleaks/releases.

| Check                                                                                  | Local                    | CI                             |
| -------------------------------------------------------------------------------------- | ------------------------ | ------------------------------ |
| `Lint`, `Typecheck`, `Knip`                                                            | `pre-push`               | yes                            |
| Tracked `.env` files                                                                   | `pre-push`               | `Secret scan`                  |
| gitleaks                                                                               | `pre-push`, if installed | `Secret scan`                  |
| Commit message                                                                         | `commit-msg`             | `PR title` checks the PR title |
| `Build`, `Image build`, `Clean tree`, `CodeQL`, `zizmor`, `Audit`, `Dependency review` | no                       | yes                            |

## Runner hardening

Every job starts with `step-security/harden-runner` in `block` mode, except the job in `image.yml`, which runs it in `audit` mode and only logs its traffic. That covers `Image build` on a PR and `Image` in a release. In `block` mode, outbound traffic goes only to the hosts in that job's `allowed-endpoints`. A request to any other host fails the step that made it, and harden-runner lists the blocked host in the job summary.

To add a host, confirm the step really needs it, then add `host:443` to that job's `allowed-endpoints`. Jobs of the same kind share a list across the workflow files, so change them together. `telemetry.nextjs.org` never goes on a list. `NEXT_TELEMETRY_DISABLED` is set instead.

Every `uses:` names a full commit SHA with a `# vX.Y.Z` comment, and the repo setting rejects an unpinned action.
