// Literal member reads only. Next inlines `process.env.NODE_ENV` by find and replace, so a dynamic
// `process.env[name]` lookup reads undefined in a client bundle.
function readEnv() {
  return {
    NODE_ENV: process.env.NODE_ENV,
    NEXT_RUNTIME: process.env.NEXT_RUNTIME,
    LANEWAY_API_URL: process.env.LANEWAY_API_URL,
    LANEWAY_STORAGE_ORIGIN: process.env.LANEWAY_STORAGE_ORIGIN,
    OTEL_EXPORTER_OTLP_ENDPOINT: process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
    VERSION: process.env.VERSION,
    FARO_COLLECTOR_URL: process.env.FARO_COLLECTOR_URL,
    FARO_APP_KEY: process.env.FARO_APP_KEY,
  }
}

type EnvVar = keyof ReturnType<typeof readEnv>

export function optionalEnv(name: EnvVar): string | undefined {
  const value = readEnv()[name]?.trim()
  return value === ""
    ? undefined
    : value
}

export function requireEnv(name: EnvVar): string {
  const value = optionalEnv(name)
  if (value === undefined) {
    throw new Error(`Missing required env var ${name}. Run the app through \`doppler run --\` or set ${name} in the environment.`)
  }
  return value
}
