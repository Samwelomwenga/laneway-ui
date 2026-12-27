import { randomUUID } from "node:crypto"
import { apiFailure } from "./api"
import { signedInUser } from "./auth"
import { confirmWithGoogle, linkGoogle, removePassword } from "./database"
import { expect, test } from "./fixtures"
import { stubGoogleFlow, stubGoogleSignUp, stubGoogleStart } from "./google"

test("laneway-api takes a seeded Google confirmation from a user with no password", async ({ page }) => {
  const { email } = await signedInUser(page)
  await linkGoogle(email)
  await removePassword(email)
  const addPassword = async () => page.request.post("/api/v1/auth/add-password", {
    headers: { "x-laneway-csrf": "1" },
    data: {
      newPassword: randomUUID(),
    },
  })

  const profile = await page.request.get("/api/v1/profile")
  expect(await profile.json()).toMatchObject({
    data: {
      hasPassword: false,
      googleLinkedAt: expect.any(String),
    },
  })
  const refused = await addPassword()
  expect(await refused.json()).toMatchObject({
    statusCode: 400,
    errors: [
      { code: "requiresGoogleConfirmation" },
    ],
  })

  await confirmWithGoogle(email)
  expect((await addPassword()).ok(), "the API refused the seeded confirmation").toBe(true)
})

test("the start stub lands where the callback would", async ({ page }) => {
  const { returnTos } = await stubGoogleStart(page, { path: "/sign-in?googleError=cancelled" })

  await page.goto("/api/v1/auth/google/start?returnTo=/w/1")

  await expect(page).toHaveURL("/sign-in?googleError=cancelled")
  expect(returnTos).toEqual(["/w/1"])
})

test("the flow stub sends the browser through the callback, which seeds before it lands", async ({ page }) => {
  let seeded = false
  const { bodies } = await stubGoogleFlow(page, "confirm", {
    path: "/privacy?googleConfirmed=1",
    seedCallbackWrites: async () => {
      seeded = true
    },
  })
  await page.goto("/privacy")

  const googleUrl = await page.evaluate(async () => {
    const response = await fetch("/api/v1/auth/google/confirm", {
      method: "POST",
      body: JSON.stringify({ returnTo: "Email" }),
    })
    const { data } = await response.json() as { data: { url: string } }
    return data.url
  })
  await page.goto(googleUrl)

  await expect(page).toHaveURL("/privacy?googleConfirmed=1")
  expect(seeded).toBe(true)
  expect(bodies).toEqual([
    { returnTo: "Email" },
  ])
})

test("the sign-up stub serves the ticket and answers the form", async ({ page }) => {
  const prefill = {
    email: "ada@example.com",
    emailTrusted: true,
    firstName: "Ada",
    lastName: null,
    photoUrl: null,
    returnTo: "/",
  }
  const { bodies } = await stubGoogleSignUp(page, prefill, apiFailure(409, "Someone already has that email.", "duplicate"))
  await page.goto("/privacy")

  const signUp = await page.evaluate(async () => {
    const ticket = await fetch("/api/v1/auth/google/sign-up")
    const finished = await fetch("/api/v1/auth/google/sign-up", {
      method: "POST",
      body: JSON.stringify({ username: "ada" }),
    })
    return { ticket: await ticket.json() as unknown, status: finished.status }
  })

  expect(signUp).toMatchObject({
    ticket: { data: prefill },
    status: 409,
  })
  expect(bodies).toEqual([
    { username: "ada" },
  ])
})
