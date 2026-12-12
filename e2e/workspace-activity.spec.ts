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

type Rule = { action: string | string[], subject: string | string[], inverted?: boolean, reason?: string }

test("a workspace member without read on Activity sees no Activity item, and the page shows the API's reason", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const reason = "Only workspace admins read this workspace's activity."
  await page.route(`**/api/v1/workspaces/${workspaceId}/abilities`, async (route) => {
    const response = await route.fetch()
    const body = await response.json() as { data: { rules: Rule[] } }
    const withoutActivity = body.data.rules.map(rule => Array.isArray(rule.subject)
      ? {
          ...rule,
          subject: rule.subject.filter(subject => subject !== "Activity"),
        }
      : rule)
    body.data.rules = [
      ...withoutActivity,
      {
        action: "read",
        subject: "Activity",
        inverted: true,
        reason,
      },
    ]
    await route.fulfill({ response, json: body })
  })

  await page.goto(`/w/${workspaceId}/settings/general`)
  const nav = page.getByRole("navigation", { name: "Workspace settings" })
  await expect(nav.getByRole("link", { name: "Members" })).toBeVisible()
  await expect(nav.getByRole("link", { name: "Activity" })).toHaveCount(0)

  await page.goto(`/w/${workspaceId}/settings/activity`)
  await expect(page.getByText(reason)).toBeVisible()
  await expect(page.getByRole("list", { name: "Workspace activity" })).toHaveCount(0)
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
