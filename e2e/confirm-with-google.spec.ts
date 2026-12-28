import type { Page } from "@playwright/test"
import type { NewUser } from "./auth"
import { leaveLaneway, seedAs } from "./api"
import { gotoHydrated, signedInUser, signIn } from "./auth"
import { downloadForm, pressDownload } from "./data-export"
import { confirmWithGoogle, linkGoogle, moveAcceptanceTo, removePassword } from "./database"
import { inTwoWeeks } from "./dates"
import { expect, test } from "./fixtures"
import { stubGoogleFlow } from "./google"

const CONFIRMED_LINE = "Confirmed with Google. Finish within 5 minutes."

async function signInOnlyWithGoogle({ email }: NewUser): Promise<void> {
  await linkGoogle(email)
  await removePassword(email)
}

async function stubConfirmation(page: Page, { email }: NewUser, path: string) {
  return stubGoogleFlow(page, "confirm", {
    path: `${path}?googleConfirmed=1`,
    seedCallbackWrites: async () => confirmWithGoogle(email),
  })
}

function confirmButton(page: Page) {
  return page.getByRole("button", { name: "Confirm with Google" })
}

test("a user with no password changes their email, and confirms again for the next change", async ({ page }) => {
  const user = await signedInUser(page)
  await signInOnlyWithGoogle(user)
  const newEmail = `new-${user.email}`
  const { bodies } = await stubConfirmation(page, user, "/settings/email")

  await gotoHydrated(page, "/settings/email")
  await expect(confirmButton(page)).toBeVisible()
  await expect(page.getByLabel("New email")).toHaveCount(0)
  await confirmButton(page).click()

  await expect(page.getByText(CONFIRMED_LINE)).toBeFocused()
  await expect(page).toHaveURL("/settings/email")
  expect(bodies).toEqual([
    { returnTo: "Email" },
  ])
  await page.getByLabel("New email").fill(newEmail)
  await page.getByRole("button", { name: "Send confirmation link" }).click()

  await expect(page.getByRole("heading", { name: `Changing to ${newEmail}` })).toBeVisible()
  await expect(page.getByRole("button", { name: "Send again" })).toHaveCount(0)
  await confirmButton(page).click()
  await page.getByRole("button", { name: "Cancel change" }).click()

  await expect(page.getByText(`Your email change is cancelled. You still sign in with ${user.email}.`)).toBeVisible()
  await expect(confirmButton(page)).toBeVisible()
})

test("a user with no password downloads their data, then leaves, from Leave Laneway", async ({ page }) => {
  const user = await signedInUser(page)
  await signInOnlyWithGoogle(user)
  const { bodies } = await stubConfirmation(page, user, "/settings/leave")
  await gotoHydrated(page, "/settings/leave")
  await expect(confirmButton(page)).toBeVisible()
  await expect(page.getByRole("checkbox")).toHaveCount(0)

  await page.getByRole("button", { name: "Download your data first" }).click()
  await downloadForm(page).getByRole("button", { name: "Confirm with Google" }).click()
  await expect(downloadForm(page).getByText(CONFIRMED_LINE)).toBeVisible()
  await expect(page.getByRole("checkbox")).toHaveCount(0)
  await pressDownload(page)

  await confirmButton(page).click()
  await page.getByRole("checkbox", { name: `I understand my account is deleted on ${inTwoWeeks()} unless I sign in and cancel.` }).click()
  await expect(page.getByRole("button", { name: "Download your data first" })).toBeVisible()
  await page.getByRole("button", { name: "Leave Laneway" }).click()

  await expect(page).toHaveURL("/left")
  expect(bodies).toEqual([
    { returnTo: "Leave" },
    { returnTo: "Leave" },
  ])
})

test("a user with no password downloads their data from Profile", async ({ page }) => {
  const user = await signedInUser(page)
  await signInOnlyWithGoogle(user)
  const { bodies } = await stubConfirmation(page, user, "/settings/profile")
  await gotoHydrated(page, "/settings/profile")

  await page.getByRole("button", { name: "Download…" }).click()
  await confirmButton(page).click()

  await expect(downloadForm(page).getByText(CONFIRMED_LINE)).toBeVisible()
  await pressDownload(page)
  await page.getByRole("button", { name: "Download…" }).click()
  await expect(confirmButton(page)).toBeVisible()
  expect(bodies).toEqual([
    { returnTo: "Profile" },
  ])
})

test("a user pending deletion, with no password and a last workspace, gets back to the download", async ({ page, context, clientIp }) => {
  const user = await signedInUser(page)
  const workspaceId = await (await seedAs(context, clientIp)).workspace("Solo")
  await gotoHydrated(page, `/w/${workspaceId}`)
  await leaveLaneway(user, clientIp)
  await page.goto("/sign-in")
  await signIn(page, user)
  await expect(page.getByRole("button", { name: "Cancel deletion" })).toBeVisible()
  await signInOnlyWithGoogle(user)
  await page.evaluate(id => localStorage.setItem("laneway:last-workspace", id), workspaceId)
  const { bodies } = await stubConfirmation(page, user, "/")
  await gotoHydrated(page, "/settings/profile")

  await page.getByRole("button", { name: "Download your data" }).click()
  await confirmButton(page).click()

  await expect(downloadForm(page).getByText(CONFIRMED_LINE)).toBeVisible()
  await expect(page).toHaveURL("/")
  await pressDownload(page)
  expect(bodies).toEqual([
    { returnTo: "PendingDeletion" },
  ])
})

test("a user with no password gets back to the form they opened on the accept screen", async ({ page, context, clientIp }) => {
  const user = await signedInUser(page)
  const workspaceId = await (await seedAs(context, clientIp)).workspace("Solo")
  await gotoHydrated(page, `/w/${workspaceId}`)
  await signInOnlyWithGoogle(user)
  await moveAcceptanceTo(user.email, "2026-12-01")
  const { bodies } = await stubConfirmation(page, user, "/")
  const leaving = page.getByRole("region", { name: "Leave Laneway" })
  await gotoHydrated(page, `/w/${workspaceId}`)

  await page.getByRole("button", { name: "Download your data" }).click()
  await confirmButton(page).click()
  await expect(downloadForm(page).getByText(CONFIRMED_LINE)).toBeVisible()
  await expect(leaving).toHaveCount(0)
  await pressDownload(page)

  await page.getByRole("button", { name: "Leave Laneway" }).click()
  await leaving.getByRole("button", { name: "Confirm with Google" }).click()
  await expect(leaving.getByText(CONFIRMED_LINE)).toBeFocused()
  await leaving.getByRole("checkbox").click()
  await leaving.getByRole("button", { name: "Leave Laneway" }).click()

  await expect(page).toHaveURL("/left")
  expect(bodies).toEqual([
    { returnTo: "AcceptTerms" },
    { returnTo: "AcceptTerms" },
  ])
})
