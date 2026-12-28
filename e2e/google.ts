import type { Page, Route } from "@playwright/test"
import type { GoogleSignUpPrefill } from "../src/types/api/auth"
import { Buffer } from "node:buffer"
import { envelope } from "./api"
import { APP_URL } from "./stack"

const GOOGLE_ROUTES = "/api/v1/auth/google"

export const GOOGLE_PHOTO_URL = "https://lh3.googleusercontent.com/a/ada"

const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")

export async function stubGooglePhoto(page: Page): Promise<void> {
  await page.route(GOOGLE_PHOTO_URL, async route => route.fulfill({ contentType: "image/png", body: PIXEL }))
}

type Landing = Readonly<{
  path: string
  seedCallbackWrites?: () => Promise<void>
}>

async function land(route: Route, { path, seedCallbackWrites }: Landing): Promise<void> {
  await seedCallbackWrites?.()
  await route.fulfill({
    status: 302,
    headers: { location: `${APP_URL}${path}` },
  })
}

/** Skips the callback. Playwright doesn't intercept the requests a redirect makes, so a stubbed callback would never run. */
export async function stubGoogleStart(page: Page, landing: Landing): Promise<{ returnTos: (string | null)[] }> {
  const returnTos: (string | null)[] = []
  await page.route(url => url.pathname === `${GOOGLE_ROUTES}/start`, async (route) => {
    returnTos.push(new URL(route.request().url()).searchParams.get("returnTo"))
    await land(route, landing)
  })
  return { returnTos }
}

export async function stubGoogleFlow(page: Page, flow: "confirm" | "link" | "undo-email-change", landing: Landing): Promise<{ bodies: unknown[] }> {
  const bodies: unknown[] = []
  await page.route(url => url.pathname === `${GOOGLE_ROUTES}/${flow}`, async (route) => {
    bodies.push(route.request().postDataJSON())
    await route.fulfill({
      json: envelope({ url: `${APP_URL}${GOOGLE_ROUTES}/callback` }),
    })
  })
  await page.route(url => url.pathname === `${GOOGLE_ROUTES}/callback`, async route => land(route, landing))
  return { bodies }
}

/** Without a `reply`, the POST goes to the real API. */
export async function stubGoogleSignUp(page: Page, prefill: GoogleSignUpPrefill, reply?: Parameters<Route["fulfill"]>[0]): Promise<{ bodies: unknown[] }> {
  const bodies: unknown[] = []
  await page.route(url => url.pathname === `${GOOGLE_ROUTES}/sign-up`, async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        json: envelope(prefill),
      })
      return
    }
    bodies.push(route.request().postDataJSON())
    await (reply === undefined
      ? route.continue()
      : route.fulfill(reply))
  })
  return { bodies }
}
