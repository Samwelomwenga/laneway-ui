# Alerting

The UI's alert rules live in laneway-api, next to the API's, so one Terraform root and one pair of contact points cover both. This page only points there.

- The rules are in laneway-api's [`terraform/alerting/rules.tf`](https://github.com/Samwelomwenga/laneway-api/blob/main/terraform/alerting/rules.tf), in the `Every minute` group, each titled with a `UI` prefix.
- Each rule has a playbook in laneway-api's [`docs/runbooks/alerts/`](https://github.com/Samwelomwenga/laneway-api/tree/main/docs/runbooks/alerts), named with a `ui-` prefix.
- [laneway-api's alerting runbook](https://github.com/Samwelomwenga/laneway-api/blob/main/docs/runbooks/alerting.md) lists them in its Rules table, with the queries and thresholds.

| Rule                     | Tier   | Fires when                                                                          |
| ------------------------ | ------ | ----------------------------------------------------------------------------------- |
| UI uptime check failing  | page   | under half the runs of the `laneway-ui-health` check pass in 15 minutes             |
| UI server error          | page   | any `RequestFailed` or `ProxyFailed` under `Laneway.Ui.Server` in 5 minutes         |
| UI telemetry stopped     | notify | no runtime metrics from the UI for 10 minutes                                       |
| UI browser errors        | notify | 3 or more Faro sessions report an exception in 15 minutes, API 5xx reports left out |
| UI error reports dropped | notify | `/api/browser-errors` hits its global limit in 15 minutes                           |

All five stay paused while laneway-api's `ui_production_hosted` Terraform variable is false. It is separate from `production_hosted`, so the hand-started demo container never pages. The go-live that hosts the UI in production flips it.

## Logs from before the SDK starts

The UI container's stderr reaches Loki as `service_name="laneway-ui-boot"`. It holds what the SDK never sees: a failed start, a crash, an unhandled rejection, and Next's own copy of each request error. Next prints a request error twice there, so expect duplicates. Read it first when the uptime rule fires and the server sent nothing.

## Read a browser stack

Faro reports minified frames, and Grafana has no source maps to resolve them.

1. Find the commit that the report's `app.version` was built from, then the `source-maps-<sha>` artifact on that commit's `main.yml` run.
2. Download and unzip it.
3. For each frame, pass its file name, line, and column:

   ```sh
   pnpm resolve-frame ./source-maps https://laneway.app/_next/static/chunks/1mfnhfym81vq0.js 1 263
   ```

The script prints the source file, line, and column.
