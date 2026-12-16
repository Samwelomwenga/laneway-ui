# Grafana Cloud

laneway-ui ships to the `lanewayapi` Grafana Cloud stack, the one laneway-api uses. [laneway-api's Grafana runbook](https://github.com/Samwelomwenga/laneway-api/blob/main/docs/runbooks/grafana.md) covers the stack itself: creating it, MFA, readers, checking that data arrives, and purging a leaked item. This page covers only what the UI adds, which is its own token and its Faro app. The [logging inventory](../security/logging-inventory.md#backend) lists what they carry.

Everything here lives in Grafana Cloud and Doppler, not in the repo. If you change a setting by hand, change it here too.

## The UI's token

The UI has its own write-only token, so revoking it never cuts off laneway-api.

1. In the Cloud Portal, under Security, open Access Policies and create a policy named `laneway-ui-otlp`. Set its realm to the `lanewayapi` stack.
2. Give it `logs:write`, `traces:write`, and `metrics:write`. Nothing else, not even read.
3. Add a token to it named `laneway-ui-prd`, expiring on the shared rotation day in [laneway-api's Terraform runbook](https://github.com/Samwelomwenga/laneway-api/blob/main/docs/runbooks/terraform.md#rotate-the-tokens-every-90-days). Copy it now, since Grafana shows it once.
4. Build the auth header from the stack's instance id and the token, as in step 5 of [laneway-api's token steps](https://github.com/Samwelomwenga/laneway-api/blob/main/docs/runbooks/grafana.md#the-apps-token). The endpoint is the same as laneway-api's.
5. In the Doppler dashboard, project `laneway-ui`, config `prd`, add:

   ```sh
   OTEL_EXPORTER_OTLP_ENDPOINT=https://otlp-gateway-prod-eu-west-2.grafana.net/otlp
   OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
   OTEL_EXPORTER_OTLP_HEADERS=Authorization=Basic%20<value from step 4>
   OTEL_SERVICE_NAME=laneway-ui
   OTEL_RESOURCE_ATTRIBUTES=deployment.environment.name=production
   ```

Never add these to the `ci` config. It syncs every secret to GitHub, and CI must ship nothing. Don't use the token the OTLP page offers to generate, since its policy may carry more scopes.

Check the token with the `curl` loop in [laneway-api's Check the data arrives](https://github.com/Samwelomwenga/laneway-api/blob/main/docs/runbooks/grafana.md#check-the-data-arrives), reading from `--project laneway-ui`. The SDK logs nothing when Grafana rejects an export.

## The Faro app

1. In the stack, open Frontend Observability and create an app named `laneway-ui`.
2. Leave the allowed origins empty. Only the UI's server posts to the collector, through `/api/browser-errors`, and a server request carries no `Origin`.
3. From the app's Web SDK Configuration tab, copy the collector URL. It reads `https://faro-collector-prod-eu-west-2.grafana.net/collect/<app key>`.
4. In Doppler `laneway-ui` `prd`, split it in two:

   ```sh
   FARO_COLLECTOR_URL=https://faro-collector-prod-eu-west-2.grafana.net/collect
   FARO_APP_KEY=<app key>
   ```

With either missing, the route drops every report and counts it as `no_key`.

## Rotate on the shared day

`laneway-ui-prd` expires with laneway-api's 90-day tokens, so the UI rotates on the same day as laneway-api, with no routine of its own.

1. Add a new token to `laneway-ui-otlp`, expiring on the next rotation day.
2. Rebuild the header and replace `OTEL_EXPORTER_OTLP_HEADERS` in `laneway-ui` `prd`.
3. Redeploy the UI, so its container reads the new value.
4. Check that `{service_name="laneway-ui"}` logs or the runtime metrics arrive in Explore, then revoke the old token.

The Faro app key doesn't expire. Rotate it only if it leaks: create a new key on the app, replace `FARO_APP_KEY`, redeploy, and delete the old key.

## Local runs

Local runs ship nothing unless you opt in. Start laneway-api's Aspire Dashboard with the UI's OTLP port published, then run the UI with three variables:

```sh
docker run --rm -d --name aspire-dashboard \
  -p 127.0.0.1:18888:18888 -p 127.0.0.1:4317:18889 -p 127.0.0.1:4318:18890 \
  -e ASPIRE_DASHBOARD_UNSECURED_ALLOW_ANONYMOUS=true \
  mcr.microsoft.com/dotnet/aspire-dashboard:13.6

OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 \
OTEL_SERVICE_NAME=laneway-ui \
OTEL_RESOURCE_ATTRIBUTES=deployment.environment.name=local \
pnpm dev
```

The dashboard at `http://localhost:18888` shows both services.
