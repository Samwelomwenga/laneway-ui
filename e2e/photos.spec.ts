import type { Locator, Page } from "@playwright/test"
import type { ProfileExtras } from "./api"
import { seedAs, seedAsNewUser } from "./api"
import { newUser, signedInUser } from "./auth"
import { expect, test } from "./fixtures"
import { GOOGLE_PHOTO_URL, stubGooglePhoto } from "./google"

function photoIn(place: Locator): Locator {
  return place.locator(`img[src="${GOOGLE_PHOTO_URL}"]`)
}

function userMenu(page: Page, email: string): Locator {
  return page.getByRole("button").filter({ hasText: email })
}

test("a member's photo shows on the board, in People, in the workspace's members and in its activity", async ({ page, context, clientIp }) => {
  await stubGooglePhoto(page)
  await signedInUser(page)
  const other = newUser()
  const otherSeed = await seedAsNewUser(other, clientIp)
  await otherSeed.profile(other, { profilePictureUrl: GOOGLE_PHOTO_URL })
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  await seed.workspaceMember(workspaceId, other.username)
  await seed.boardMember(boardId, other.username, "Normal")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  const stack = page.getByRole("button", { name: "Board members, 2" })
  await expect(photoIn(stack)).toBeVisible()
  await stack.click()
  const people = page.getByRole("dialog", { name: "People" })
  await expect(photoIn(people.getByRole("listitem").filter({ hasText: `@${other.username}` }))).toBeVisible()

  await page.goto(`/w/${workspaceId}/settings/members`)
  const members = page.getByRole("list", { name: "Workspace members" })
  await expect(photoIn(members.getByRole("listitem").filter({ hasText: `@${other.username}` }))).toBeVisible()
  await expect(photoIn(members)).toHaveCount(1)

  await otherSeed.board(workspaceId, "Backlog")
  await page.goto(`/w/${workspaceId}/settings/activity`)
  const activity = page.getByRole("list", { name: "Workspace activity" })
  await expect(photoIn(activity.getByRole("listitem").filter({ hasText: "created Backlog" }))).toBeVisible()
})

test("a photo that fails to load falls back to initials", async ({ page, context, clientIp }) => {
  await page.route(GOOGLE_PHOTO_URL, async route => route.fulfill({ status: 404 }))
  const user = await signedInUser(page)
  await (await seedAs(context, clientIp)).profile(user, { profilePictureUrl: GOOGLE_PHOTO_URL })

  const refused = page.waitForResponse(GOOGLE_PHOTO_URL)
  await page.goto("/settings/profile")
  expect((await refused).status()).toBe(404)

  const menu = userMenu(page, user.email)
  await expect(menu.getByText("AT", { exact: true })).toBeVisible()
  await expect(photoIn(menu)).toHaveCount(0)
})

test("Remove photo takes it out of the user menu for good, Undo puts it back, and the rest of the profile stays", async ({ page, context, clientIp }) => {
  await stubGooglePhoto(page)
  const user = await signedInUser(page)
  const kept: ProfileExtras = {
    bio: "Keeps the roadmap honest.",
    location: "Nairobi",
    phoneNumber: "+254700000000",
  }
  await (await seedAs(context, clientIp)).profile(user, { ...kept, profilePictureUrl: GOOGLE_PHOTO_URL })
  const menu = userMenu(page, user.email)

  await page.goto("/settings/profile")
  await expect(photoIn(menu)).toBeVisible()
  await page.getByRole("button", { name: "Remove photo" }).click()
  await expect(photoIn(menu)).toHaveCount(0)
  await page.getByRole("button", { name: "Undo" }).click()
  await expect(photoIn(menu)).toBeVisible()

  await page.getByRole("button", { name: "Remove photo" }).click()
  await expect(page.getByText("Removed your photo.")).toBeVisible()
  await page.reload()

  await expect(menu.getByText("AT", { exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Remove photo" })).toHaveCount(0)
  const saved = await page.evaluate(async () => (await fetch("/api/v1/profile")).json() as Promise<unknown>)
  expect(saved).toMatchObject({
    data: { ...kept, profilePictureUrl: null },
  })
})
