import { seedAs, seedAsNewUser } from "./api"
import { newUser, signedInUser } from "./auth"
import { expect, test } from "./fixtures"

test("workspace activity lists a rename, a board create, and a member add, newest first", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const member = newUser()
  await seedAsNewUser(member, clientIp)
  const workspaceId = await seed.workspace("Product")
  await seed.renameWorkspace(workspaceId, "Product team")
  await seed.board(workspaceId, "Roadmap")
  await seed.workspaceMember(workspaceId, member.username)

  await page.goto(`/w/${workspaceId}/settings/general`)
  await page.getByRole("navigation", { name: "Workspace settings" }).getByRole("link", { name: "Activity" }).click()

  const changes = page
    .getByRole("list", { name: "Workspace activity" })
    .getByRole("listitem")
    .filter({ hasText: /renamed the workspace|created Roadmap|added .* to this workspace/ })
  await expect(changes).toHaveCount(3)
  await expect(changes.nth(0)).toContainText(`added ${member.firstName} ${member.lastName} to this workspace as a workspace member`)
  await expect(changes.nth(1)).toContainText("created Roadmap")
  await expect(changes.nth(2)).toContainText("renamed the workspace \"Product\" to this workspace")
})

test("a visitor on a Public board gets no workspace Activity section", async ({ page, clientIp }) => {
  await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Open roadmap", "Public")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await expect(page.getByRole("heading", { name: "Open roadmap" })).toBeVisible()
  await page.goto(`/w/${workspaceId}/settings/activity`)

  await expect(page.getByRole("heading", { name: "Only workspace members see this page." })).toBeVisible()
  await expect(page.getByRole("link", { name: "Activity" })).toHaveCount(0)
  await expect(page.getByRole("list", { name: "Workspace activity" })).toHaveCount(0)
})
