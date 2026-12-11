// Literal member reads only. Next inlines `process.env.NODE_ENV` by find and replace, so a dynamic
// `process.env[name]` lookup reads undefined in a client bundle.
const ENV = {
  NODE_ENV: process.env.NODE_ENV,
  LANEWAY_API_URL: process.env.LANEWAY_API_URL,
  LANEWAY_STORAGE_ORIGIN: process.env.LANEWAY_STORAGE_ORIGIN,
} as const

type EnvVar = keyof typeof ENV

export function optionalEnv(name: EnvVar): string | undefined {
  const value = ENV[name]?.trim()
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
