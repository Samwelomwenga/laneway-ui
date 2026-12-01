import type { Environment } from "vitest/runtime"
import { builtinEnvironments } from "vitest/runtime"

const NODE_FETCH_KEYS = [
  "fetch",
  "Headers",
  "Request",
  "Response",
  "FormData",
  "AbortController",
  "AbortSignal",
] as const

// happy-dom's fetch classes enforce the browser's forbidden headers, so the server code that sends
// `cookie` and reads `set-cookie` can't run under them. Node's classes follow the Fetch spec too.
const environment: Environment = {
  ...builtinEnvironments["happy-dom"],
  name: "happy-dom-node-fetch",
  async setup(global, options) {
    const node = NODE_FETCH_KEYS.map(key => [
      key,
      Object.getOwnPropertyDescriptor(global, key),
    ] as const)
    const happyDom = await builtinEnvironments["happy-dom"].setup(global, options)
    for (const [key, descriptor] of node) {
      if (descriptor !== undefined) {
        Object.defineProperty(global, key, descriptor)
      }
    }
    return happyDom
  },
}

export default environment
