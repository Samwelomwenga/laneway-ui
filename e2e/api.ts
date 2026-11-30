import type { Credentials } from "./auth"
import { expect } from "@playwright/test"
import { API_URL } from "./stack"

const EMAIL_REQUEST_CAP = 50

type Call = {
  clientIp: string
  body?: object
  cookie?: string
}

async function postAsProxy(path: string, { clientIp, body, cookie }: Call): Promise<Response> {
  const headers = new Headers({
    "x-forwarded-for": clientIp,
    "x-forwarded-proto": "https",
    "x-laneway-csrf": "1",
  })
  if (body !== undefined) {
    headers.set("content-type", "application/json")
  }
  if (cookie !== undefined) {
    headers.set("cookie", cookie)
  }
  return fetch(new URL(path, API_URL), {
    method: "POST",
    headers,
    body: body === undefined
      ? undefined
      : JSON.stringify(body),
  })
}

/** Signs in as a new session outside the browser, then ends every session the user has. */
export async function signOutEverywhere(user: Credentials, clientIp: string): Promise<void> {
  const signIn = await postAsProxy("/api/v1/auth/sign-in", {
    clientIp,
    body: { email: user.email, password: user.password },
  })
  expect(signIn.status, "the API sign-in failed").toBe(200)
  const cookie = signIn.headers.getSetCookie().map(header => header.split(";", 1)[0]).join("; ")

  const signOut = await postAsProxy("/api/v1/auth/sign-out-everywhere", { clientIp, cookie })
  expect(signOut.ok, "sign out everywhere failed").toBe(true)
}

/** Spends the hourly email-request allowance for `clientIp`, so its next request gets a 429. */
export async function spendEmailRequests(clientIp: string): Promise<void> {
  for (let request = 0; request < EMAIL_REQUEST_CAP; request++) {
    const response = await postAsProxy("/api/v1/auth/forgot-password", {
      clientIp,
      body: { email: `e2e-${request}@example.com` },
    })
    if (response.status === 429) {
      return
    }
    expect(response.ok, "forgot password failed before its rate limit").toBe(true)
  }
  throw new Error(`forgot password took ${EMAIL_REQUEST_CAP} requests without a 429`)
}
