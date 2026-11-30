import { API_URL } from "./stack"

const READY_TIMEOUT_MS = 60_000

export default async function waitForApi(): Promise<void> {
  const deadline = Date.now() + READY_TIMEOUT_MS
  while (Date.now() < deadline) {
    if (await isReady()) {
      return
    }
    await new Promise(resolve => setTimeout(resolve, 1_000))
  }
  throw new Error(`laneway-api isn't ready at ${API_URL}. Start it with \`docker compose -f compose.e2e.yaml up -d\`.`)
}

async function isReady(): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}/health/ready`)
    return response.ok
  }
  catch {
    return false
  }
}
