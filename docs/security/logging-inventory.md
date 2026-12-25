# Logging inventory

What laneway-ui ships about server errors and browser errors, and what it never ships. This meets ASVS 16.1.1 for the UI. A change that adds an event, a field, a counter, a tag, or a browser report field updates this file in the same diff.

laneway-api keeps [its own inventory](https://github.com/Samwelomwenga/laneway-api/blob/main/docs/security/logging-inventory.md). That file owns the shared Grafana Cloud stack: its readers, its tokens, its retention, and the reasons in [ADR 0012](https://github.com/Samwelomwenga/laneway-api/blob/main/docs/adr/0012-grafana-cloud-for-telemetry-without-sentry.md). This file answers only for what the UI sends.

## Sink

The Next server ships logs, traces, and metrics over OTLP `http/protobuf`, through `NodeSDK` from `@opentelemetry/sdk-node`. `register()` in `src/instrumentation.ts` starts it only when `OTEL_EXPORTER_OTLP_ENDPOINT` is set, so local dev, CI, and E2E ship nothing by default. OTLP carries each field as its own attribute, so a value can't forge a second entry. Retention is at most 30 days, and 14 on the free tier.

The browser reports errors through the Grafana Faro Web SDK. It posts to `/api/browser-errors` on the UI's own origin, and that route handler forwards a rebuilt batch to the Faro collector. The browser never talks to Grafana.

App code never calls `console`. The container's stderr still holds Next's own output, such as a request error it prints, a failed `register()`, an unhandled rejection, or a failed `after()` callback. laneway-api's Alloy config ships it as `laneway-ui-boot`, and laneway-api's inventory lists that source.

## Backend

Production ships to the `lanewayapi` Grafana Cloud stack, the one laneway-api uses. Both repos share every free tier cap.

- The UI has its own token, `laneway-ui-prd`, under the access policy `laneway-ui-otlp`. It holds `logs:write`, `traces:write`, and `metrics:write` only. Revoking it leaves laneway-api's telemetry running. [The Grafana runbook](../runbooks/grafana.md) has the steps.
- Doppler project `laneway-ui`, config `prd`, holds the OTLP endpoint, the token header, and the Faro app key and collector URL. The `ci` config holds none of them.
- The resource carries `service.name=laneway-ui`, `deployment.environment.name=production`, and `service.version` from the `VERSION` variable, plus the SDK's own `telemetry.sdk.*` attributes. Only the env resource detector runs, so no host, process, or OS attribute ships.
- Locally, run laneway-api's Aspire Dashboard with `-p 127.0.0.1:4318:18890` and set `OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318`, `OTEL_SERVICE_NAME=laneway-ui`, and `OTEL_RESOURCE_ATTRIBUTES=deployment.environment.name=local`.
- A rejected export is silent. `NodeSDK` creates no diagnostic logger unless `OTEL_LOG_LEVEL` is set.
- On `SIGTERM`, Next exits without flushing the SDK. A deploy can lose up to one batch.

## Alerting

Five rules in laneway-api's alerting Terraform watch the UI. [The UI alerting runbook](../runbooks/alerting.md) links them and their playbooks.

## Fields on every entry

The record itself holds the time, the level, the scope name, the event name, the trace id and span id, and the exception when there is one. The stable key for an event is the scope name plus the event name. The SDK expands the exception into these attributes:

| Field                  | Carries                               |
| ---------------------- | ------------------------------------- |
| `exception.type`       | the error's name, such as `TypeError` |
| `exception.message`    | the error's message, whole            |
| `exception.stacktrace` | the error's stack                     |

`onRequestError` runs inside the span that failed, so a `RequestFailed` record carries that request's trace id.

## Server events

The Next server logs under the `Laneway.Ui.Server` scope, through `logs.getLogger` from `@opentelemetry/api`.

| Event           | Level | Fields                                                                                    |
| --------------- | ----- | ----------------------------------------------------------------------------------------- |
| `RequestFailed` | Error | the exception, `digest`, `method`, `routePath`, `routeType`, `routerKind`, `renderSource` |
| `ProxyFailed`   | Error | the exception, `method`, `route`                                                          |

`RequestFailed` logs from `onRequestError`, once for each server component render, route handler, or server action that throws. That includes a render that throws inside `<Suspense>` and still answers 200. Next skips `notFound()`, `redirect()`, and its own bailouts. `digest` is the hash Next gives a server component error, and the browser's report of the same error quotes it. `routePath` is Next's route file path, such as `/w/[workspaceId]/b/[boardId]`. `routeType` is `render`, `route`, or `action`. `routerKind` is `App Router`. `renderSource` is `react-server-components`, `react-server-components-payload`, or `server-rendering`, and it is left off for a route handler.

`ProxyFailed` logs when `src/proxy.ts` throws, and the proxy then rethrows. Next 16.4 never calls `onRequestError` for a proxy throw. `route` is the app route pattern from `routePattern`, else `unmatched`.

`method` is `GET`, `HEAD`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`, `TRACE`, or `CONNECT`, and `other` for anything else.

## Counters

The `Laneway.Ui.Server` meter holds one counter. Its tag holds only a fixed set, and never the client IP.

| Counter                   | Tags                                                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `laneway_ui_faro_dropped` | `reason`: `ip_limit`, `global_limit`, `too_large`, `bad_origin`, `no_key`, `unparseable`, `no_app_frame`, or `no_session` |

Each request the report route turns away counts once. `no_app_frame` counts each exception dropped for having no frame from `/_next/static/`. A field the route strips from a batch it forwards doesn't count. Every reason starts at 0 when the server boots. PromQL's `increase()` ignores a series' first sample, so a counter born at its first drop would hide that drop from the alert rule.

## Runtime metrics

`@opentelemetry/instrumentation-runtime-node` is the only metrics instrumentation. It ships the event loop, garbage collection, and heap series every 60 seconds, at zero traffic too, so the UI telemetry stopped alert has data to watch. Its series carry no request value. The allowlist check skips them.

## Spans

Next makes the spans. They ship whole except for what `SpanScrub` removes before export:

- `http.target` on every span. Next puts the raw URL there, query string included.
- A `fetch` span's `http.url`, name, and `next.span_name`, which `SpanScrub` cuts to the scheme and host. The report route's forward is such a span, and its full URL holds the Faro app key.

`http.route`, `next.route`, `next.segment`, `http.status_code`, the status message, and any `exception` event stay. A sampler drops every span under a request to `/api/health`. The UI ignores an inbound `traceparent`, since the SDK installs no propagator, so a client can't join a UI trace. The UI links to laneway-api's trace through the `traceId` the API returns. The allowlist check skips spans, and the canary covers them.

## Browser reports

The Faro SDK runs `ErrorsInstrumentation` and `SessionInstrumentation` only. It sends no browser meta, no user meta, no web vitals, and no traces. It reports:

- `window` errors and unhandled rejections.
- A render error that `src/app/error.tsx` or `src/app/global-error.tsx` catches. React 19 never rethrows those, so each boundary reports from an effect.
- A laneway-api 5xx that a query or a mutation still has after its retries. A 4xx, a `NetworkError`, and a `SessionEndedError` don't report.

`/api/browser-errors` parses each batch and builds a new one from the fields below. Anything else is dropped. That covers `logs`, `measurements`, `events`, `traces`, `meta.browser`, `meta.user`, `meta.view`, and every context key not listed.

| Field                                       | Kept as                                                                         |
| ------------------------------------------- | ------------------------------------------------------------------------------- |
| `meta.app.name`                             | a short name                                                                    |
| `meta.app.version`                          | the server's `VERSION`, never the browser's                                     |
| `meta.app.environment`                      | a short name                                                                    |
| `meta.sdk.name`                             | a short name                                                                    |
| `meta.sdk.version`                          | a short version                                                                 |
| `meta.session.id`                           | Faro's random session id, which lives in `sessionStorage` and dies with the tab |
| `meta.page.url`                             | the app route pattern, such as `/w/[workspaceId]`, else `unmatched`             |
| `exceptions[].type`                         | the error's name, else `Error`                                                  |
| `exceptions[].value`                        | the message, whole                                                              |
| `exceptions[].timestamp`                    | an ISO time                                                                     |
| `exceptions[].stacktrace.frames[].filename` | a file under `/_next/static/`, with no query string or fragment                 |
| `exceptions[].stacktrace.frames[].function` | a function name                                                                 |
| `exceptions[].stacktrace.frames[].lineno`   | a line number                                                                   |
| `exceptions[].stacktrace.frames[].colno`    | a column number                                                                 |
| `exceptions[].context.source`               | `route-boundary`, `global-boundary`, or `api`                                   |
| `exceptions[].context.digest`               | a server component error's digest                                               |
| `exceptions[].context.apiTraceId`           | laneway-api's trace id, 32 hex characters                                       |
| `exceptions[].context.status`               | laneway-api's 5xx status                                                        |

Frames from any other file are dropped, and an exception left with no frame is dropped too. That stops browser extensions from reporting through the route. The route forwards neither the user agent nor the client IP. It copies the kept session id into the `X-Faro-Session-Id` header, because the collector refuses a batch without it. A batch with no valid session id goes nowhere and counts as `no_session`.

`clearBrowserState()` calls `faro.api.resetSession()` whenever a session ends, so two people who use one tab never share a Faro session id.

Faro runs on legitimate interest with no consent. Adding web vitals, user meta, tracing, session replay, or a persistent session id reopens that basis. Read laneway-api's [data protection records](https://github.com/Samwelomwenga/laneway-api/blob/main/docs/security/data-protection.md) before any Faro change, and update them in the same release.

`pnpm build` moves the browser source maps out of `.next/static`, so the app never serves them, and nothing uploads them to Grafana. `main.yml` keeps each commit's maps as the `source-maps-<sha>` artifact, and `pnpm resolve-frame` turns a reported frame back into a source line.

### Why the route rebuilds batches and rate-limits

Faro's defaults send the full page URL, the user agent, and console output. A denylist in the browser would have to keep up with every new Faro field. Rebuilding on the server makes it an allowlist, like laneway-api's, and the canary tests can hold it.

The route is public, since signed-out pages report too, and the Faro collector bills logs against the stack's shared logs cap. Past that cap Grafana drops data for the rest of the month, laneway-api's security log included. So the route caps the damage before anything reaches the collector:

- `Origin` must match the request's host.
- The body is capped at 64 KB.
- 10 reports a minute per `CF-Connecting-IP`, and 60 a minute in all, counted in memory. The UI runs as one container.

At 60 batches of 64 KB a minute, a flood costs about 5 GB a month, a tenth of the logs cap.

## Never logged

- A password, in any form.
- An email address, in any form.
- A token of any kind, or a link built from one. Email links carry theirs in the fragment.
- The user agent.
- The raw path. Fields name the route pattern instead.
- A query string or a fragment.
- Request or response headers, cookies included.
- A request or response body.
- Card, list, board, workspace, and comment text.
- Attachment file names.
- The client IP.
- Faro's `meta.browser` and `meta.user`.

Error messages are the one exception. Both the server and the browser ship them whole, since a message is often the only clue. A message can quote a value. `JSON.parse` on a broken reply, for example, quotes a fragment of the text it choked on, and that text could be card content. Nothing in our own code puts a value from this list into an error message.

## Enforcement

- `src/lib/telemetry/server.canary.test.ts` starts the real pipeline with in-memory exporters. It plants a query, a `returnTo`, a path id, a cookie, a user agent, and an email in a request, then calls the real `onRequestError` and a throwing `proxy()`. It fails if any planted value reaches an exported log, span, or metric, if a span keeps `http.target`, or if a health probe makes a span.
- `src/lib/telemetry/faro-proxy.test.ts` posts batches to the report route with `fetch` stubbed. It fails if the forwarded body carries a full page URL, browser meta, user meta, a frame file name with a query, an extension-only exception, an unknown context key, the user agent, or the client IP.
- Both canaries run the allowlist check from `src/test/logging-inventory.ts`. It reads this file's tables and fails when a log, a counter tag, or a forwarded browser field isn't listed. A reshaped table fails the run with the section's name.

## Request values

No field carries a value from the request unless the code checks it against a known set or a fixed shape first. `method` is a fixed set. `route` and `meta.page.url` come from the app's own route list. `apiTraceId` must be 32 hex characters, `status` a 5xx code, and `source` one of three names. Error messages are the exception above.
