import type { Page } from "@playwright/test"
import { seedAsNewUser } from "./api"
import { gotoHydrated, newUser, signIn } from "./auth"
import { emailToken } from "./database"
import { inTwoWeeks } from "./dates"
import { expect, test } from "./fixtures"

async function askForLink(page: Page, email: string): Promise<void> {
  await gotoHydrated(page, "/delete-account")
  await page.getByLabel("Email").fill(email)
  await page.getByRole("button", { name: "Send delete link" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible()
}

async function openLink(page: Page, token: string): Promise<void> {
  await page.goto(`/delete-account/confirm#token=${token}`)
  await page.getByRole("button", { name: "See what gets deleted" }).click()
}

test("the emailed link names what goes and what blocks it, then starts a pending deletion", async ({ page, context, clientIp }) => {
  const user = newUser()
  const seed = await seedAsNewUser(user, clientIp)
  await seed.workspace("Solo")
  const designId = await seed.workspace("Design")
  const teammate = newUser()
  await seedAsNewUser(teammate, clientIp)
  const { userId: teammateId } = await seed.workspaceMember(designId, teammate.username)
  await askForLink(page, user.email)
  const token = await emailToken(user.email, "ConfirmDeletion")
  const date = inTwoWeeks()

  await openLink(page, token)
  await expect(page.getByRole("heading", { level: 1, name: `Delete the account for ${user.email}?` })).toBeVisible()
  await expect(page.getByText("You're the only admin of Design.")).toBeVisible()
  await page.getByRole("checkbox").click()
  await expect(page.getByRole("button", { name: "Delete my account" })).toBeDisabled()

  await seed.removeWorkspaceMember(designId, teammateId)
  await openLink(page, token)
  await expect(page.getByRole("region", { name: "Workspaces that get deleted too" }).getByRole("listitem")).toHaveText(["Design", "Solo"])
  const confirm = page.getByRole("button", { name: "Delete my account" })
  await expect(confirm).toBeDisabled()
  await page.getByRole("checkbox", { name: `I understand my account is deleted on ${date} unless I sign in and cancel.` }).click()
  await confirm.click()
  await expect(page.getByRole("heading", { level: 1, name: `Your account will be deleted on ${date}` })).toBeVisible()

  const usedLink = await context.newPage()
  await openLink(usedLink, token)
  await expect(usedLink.getByRole("heading", { level: 1, name: "This link doesn't work anymore" })).toBeVisible()
  await usedLink.getByRole("button", { name: "Get a new link" }).click()
  await expect(usedLink).toHaveURL("/delete-account")

  await page.goto("/")
  await expect(page).toHaveURL(/\/sign-in/)
  await signIn(page, user)
  await expect(page.getByRole("button", { name: "Cancel deletion" })).toBeVisible()
})

test("the sign-in footer opens the page, which says what deletion erases and keeps", async ({ page }) => {
  await page.goto("/sign-in")
  await page.getByRole("navigation", { name: "Legal" }).getByRole("link", { name: "Delete your account" }).click()

  await expect(page).toHaveURL("/delete-account")
  await expect(page.getByRole("link", { name: "privacy@samwelomwenga.com" })).toBeVisible()
  await expect(page.getByRole("navigation", { name: "Legal" })).toBeVisible()
  const kept = page.getByRole("region", { name: "Kept" })
  await expect(kept).toBeHidden()
  await page.getByText("What deletion removes and what it keeps").click()
  await expect(page.getByRole("region", { name: "Erased" })).toBeVisible()
  await expect(kept).toBeVisible()
})

test("the reply is the same whether or not the address has a user", async ({ page, clientIp }) => {
  const user = newUser()
  await seedAsNewUser(user, clientIp)
  const replyTo = async (email: string) => {
    await askForLink(page, email)
    return (await page.getByRole("main").innerText()).replaceAll(email, "that address")
  }

  expect(await replyTo(newUser().email)).toBe(await replyTo(user.email))
})
