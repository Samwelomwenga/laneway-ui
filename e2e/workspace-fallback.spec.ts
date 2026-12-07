import type { Page, Route } from "@playwright/test"
import { seedAs, seedAsNewUser } from "./api"
import { newUser, signedInUser } from "./auth"
import { expect, test } from "./fixtures"

const WORKSPACE_LIST = /\/api\/v1\/workspaces\?/

async function holdWorkspaceList(page: Page): Promise<() => Promise<void>> {
  const held: Route[] = []
  let released = false
  await page.route(WORKSPACE_LIST, async (route) => {
    if (released) {
      await route.continue()
      return
    }
    held.push(route)
  })
  return async () => {
    released = true
    await Promise.all(held.map(async route => route.continue()))
  }
}

test("a fresh user with two workspaces lands on the newer one", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  await seed.workspace("Older")
  const newerId = await seed.workspace("Newer")

  await page.goto("/")

  await expect(page).toHaveURL(`/w/${newerId}`)
  await expect(page.getByRole("heading", { level: 1, name: "Newer" })).toBeVisible()
})

test("a stored id lands on its workspace without waiting for the workspace list", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const olderId = await seed.workspace("Older")
  await seed.workspace("Newer")
  await page.goto(`/w/${olderId}`)
  await expect(page.getByRole("heading", { level: 1, name: "Older" })).toBeVisible()
  const release = await holdWorkspaceList(page)

  await page.goto("/")

  await expect(page).toHaveURL(`/w/${olderId}`)
  await release()
  await expect(page.getByRole("heading", { level: 1, name: "Older" })).toBeVisible()
})

test("a stored id for a workspace the user left falls back to the newest and is overwritten", async ({ page, context, clientIp }) => {
  const user = await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const owner = await seedAsNewUser(newUser(), clientIp)
  await seed.workspace("Older")
  const newerId = await seed.workspace("Newer")
  const sharedId = await owner.workspace("Shared")
  const { userId } = await owner.workspaceMember(sharedId, user.username)
  await page.goto(`/w/${sharedId}`)
  await expect(page.getByRole("heading", { level: 1, name: "Shared" })).toBeVisible()
  await owner.removeWorkspaceMember(sharedId, userId)

  await page.goto("/")

  await expect(page).toHaveURL(`/w/${newerId}`)
  await expect(page.getByRole("heading", { level: 1, name: "Newer" })).toBeVisible()

  const release = await holdWorkspaceList(page)
  await page.goto("/")
  await expect(page).toHaveURL(`/w/${newerId}`)
  await release()
})

test("a user removed while on the workspace falls back past the cached list", async ({ page, context, clientIp }) => {
  const user = await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const ownId = await seed.workspace("Own")
  const sharedId = await owner.workspace("Shared")
  const { userId } = await owner.workspaceMember(sharedId, user.username)
  await page.goto(`/w/${sharedId}`)
  await expect(page.getByRole("heading", { level: 1, name: "Shared" })).toBeVisible()
  await owner.removeWorkspaceMember(sharedId, userId)

  await page.getByRole("button", { name: "Private" }).click()

  await expect(page).toHaveURL(`/w/${ownId}`)
  await expect(page.getByRole("heading", { level: 1, name: "Own" })).toBeVisible()
})

test("a user who left their only workspace sees the no-workspace edge", async ({ page, clientIp }) => {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const sharedId = await owner.workspace("Shared")
  const { userId } = await owner.workspaceMember(sharedId, user.username)
  await page.goto(`/w/${sharedId}`)
  await expect(page.getByRole("heading", { level: 1, name: "Shared" })).toBeVisible()
  await owner.removeWorkspaceMember(sharedId, userId)

  await page.goto("/")

  await expect(page.getByRole("heading", { level: 1, name: "Nowhere to put a board yet" })).toBeVisible()
})

test("a user with no workspace sees the edge at /", async ({ page }) => {
  await signedInUser(page)

  await page.goto("/")

  await expect(page.getByRole("heading", { level: 1, name: "Nowhere to put a board yet" })).toBeVisible()
  await expect(page).toHaveURL("/")
  await page.getByRole("button", { name: "Create a workspace" }).click()
  await expect(page.getByRole("dialog", { name: "Create a workspace" })).toBeVisible()
})
