import type { Browser, BrowserContext, Page } from "@playwright/test"
import { seedAs, seedAsNewUser } from "./api"
import { newUser, signedInUser } from "./auth"
import { expect, test } from "./fixtures"

function settingsNav(page: Page) {
  return page.getByRole("navigation", { name: "Workspace settings" })
}

async function seedWorkspace(page: Page, context: BrowserContext, clientIp: string) {
  const user = await signedInUser(page)
  const other = newUser()
  await seedAsNewUser(other, clientIp)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  await seed.board(workspaceId, "Roadmap")
  await seed.workspaceMember(workspaceId, other.username)
  return { user, other, workspaceId }
}

test("the sidebar's Members link opens Members, and the nav count matches", async ({ page, context, clientIp }) => {
  const { user, other, workspaceId } = await seedWorkspace(page, context, clientIp)

  await page.goto(`/w/${workspaceId}`)
  const group = page.getByRole("region", { name: "Workspace" })
  await group.getByRole("link", { name: /^Members/ }).click()

  await expect(page).toHaveURL(`/w/${workspaceId}/settings/members`)
  await expect(page.getByRole("heading", { level: 1, name: "Product" })).toBeVisible()
  await expect(settingsNav(page).getByRole("link", { name: /^Members/ })).toHaveText("Members2")
  const members = page.getByRole("list", { name: "Workspace members" })
  await expect(members.getByRole("listitem").filter({ hasText: `@${user.username}` })).toContainText("Admin")
  await expect(members.getByRole("listitem").filter({ hasText: `@${other.username}` })).toContainText("Normal")
})

test("the home member stack opens Members", async ({ page, context, clientIp }) => {
  const { other, workspaceId } = await seedWorkspace(page, context, clientIp)

  await page.goto(`/w/${workspaceId}`)
  await page.getByRole("button", { name: "Workspace members, 2" }).click()

  await expect(page).toHaveURL(`/w/${workspaceId}/settings/members`)
  await expect(page.getByRole("list", { name: "Workspace members" })).toContainText(`@${other.username}`)
})

test("a board-only user sees no Workspace group or stack, and the URL shows the edge", async ({ page, clientIp }) => {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Shared board")
  await owner.boardMember(boardId, user.username, "Normal")

  await page.goto(`/w/${workspaceId}`)
  await expect(page.getByRole("heading", { name: /^Boards/ })).toBeVisible()
  await expect(page.getByRole("region", { name: "Workspace" })).toHaveCount(0)
  await expect(page.getByRole("button", { name: /^Workspace members/ })).toHaveCount(0)

  await page.goto(`/w/${workspaceId}/settings/members`)
  await expect(page.getByRole("heading", { level: 1, name: "Only workspace members see this page." })).toBeVisible()
  await expect(page.getByRole("button", { name: "Go to your boards" })).toHaveAttribute("href", "/")
})

test.describe("at phone width", () => {
  test.use({
    viewport: { width: 390, height: 844 },
  })

  test("the index lists the sections, and Members opens with a back button", async ({ page, context, clientIp }) => {
    const { other, workspaceId } = await seedWorkspace(page, context, clientIp)

    await page.goto(`/w/${workspaceId}/settings`)
    await expect(settingsNav(page).getByRole("link", { name: /^General/ })).toBeVisible()
    await settingsNav(page).getByRole("link", { name: /^Members/ }).click()

    await expect(page).toHaveURL(`/w/${workspaceId}/settings/members`)
    await expect(page.getByRole("list", { name: "Workspace members" })).toContainText(`@${other.username}`)
    await expect(settingsNav(page)).toBeHidden()
    await page.getByRole("button", { name: "Workspace settings" }).click()
    await expect(page).toHaveURL(`/w/${workspaceId}/settings`)
    await expect(settingsNav(page)).toBeVisible()
  })
})

test("at desktop width the index opens General", async ({ page, context, clientIp }) => {
  const { workspaceId } = await seedWorkspace(page, context, clientIp)

  await page.goto(`/w/${workspaceId}/settings`)

  await expect(page).toHaveURL(`/w/${workspaceId}/settings/general`)
  await expect(page.getByRole("heading", { level: 2, name: "General" })).toBeVisible()
  await expect(page.getByRole("form", { name: "General" }).getByRole("radio", { name: /^Private/ })).toBeChecked()
})

function addForm(page: Page) {
  return page.getByRole("form", { name: "Add people" })
}

async function addPerson(page: Page, value: string) {
  const form = addForm(page)
  await form.getByLabel("Username or email").fill(value)
  await form.getByRole("button", { name: "Add" }).click()
  return form
}

function memberRow(page: Page, username: string) {
  return page.getByRole("list", { name: "Workspace members" }).getByRole("listitem").filter({ hasText: `@${username}` })
}

test("an admin adds a member by username and an invite by email, then revokes the invite", async ({ page, context, clientIp }) => {
  const { workspaceId } = await seedWorkspace(page, context, clientIp)
  const colleague = newUser()
  await seedAsNewUser(colleague, clientIp)
  const email = newUser().email

  await page.goto(`/w/${workspaceId}/settings/members`)
  const form = await addPerson(page, colleague.username)
  await expect(form.getByRole("status")).toHaveText(`${colleague.firstName} ${colleague.lastName} joined the workspace.`)
  await expect(memberRow(page, colleague.username)).toContainText("Normal")
  await expect(settingsNav(page).getByRole("link", { name: /^Members/ })).toHaveText("Members3")

  await addPerson(page, email)
  await expect(form.getByRole("status")).toHaveText(`We emailed an invite to ${email}. It lasts 30 days.`)

  await settingsNav(page).getByRole("link", { name: "Invites" }).click()
  await expect(page).toHaveURL(`/w/${workspaceId}/settings/invites`)
  const invites = page.getByRole("list", { name: "Workspace invites" })
  await expect(invites.getByText(email, { exact: true })).toBeVisible()
  await expect(invites).toContainText("Ends in 30 days")
  const revoked = page.waitForResponse(response => response.request().method() === "DELETE" && response.url().includes("/invites/"))
  await invites.getByRole("button", { name: `Revoke the invite for ${email}` }).click()
  expect((await revoked).ok()).toBe(true)
  await expect(invites).toHaveCount(0)
  await expect(page.getByText("No invites waiting.")).toBeVisible()

  await page.reload()
  await expect(page.getByText("No invites waiting.")).toBeVisible()
  await expect(page.getByText(email)).toHaveCount(0)
})

test("an admin makes a member an admin, and the role sticks after a reload", async ({ page, context, clientIp }) => {
  const { other, workspaceId } = await seedWorkspace(page, context, clientIp)

  await page.goto(`/w/${workspaceId}/settings/members`)
  await memberRow(page, other.username).getByRole("combobox", { name: `Role for ${other.firstName} ${other.lastName}` }).click()
  await page.getByRole("option", { name: "Admin" }).click()
  await expect(page.getByRole("status").filter({ hasText: "is now a workspace admin." })).toHaveText(`${other.firstName} ${other.lastName} is now a workspace admin.`)

  await page.reload()
  await expect(memberRow(page, other.username).getByRole("combobox")).toHaveText("Admin")
})

test("removing a member takes them off both boards they were on", async ({ page, context, clientIp }) => {
  const { other, workspaceId } = await seedWorkspace(page, context, clientIp)
  const seed = await seedAs(context, clientIp)
  const boardIds = [await seed.board(workspaceId, "Launch"), await seed.board(workspaceId, "Hiring")]
  for (const boardId of boardIds) {
    await seed.boardMember(boardId, other.username, "Normal")
  }

  await page.goto(`/w/${workspaceId}/settings/members`)
  await memberRow(page, other.username).getByRole("button", { name: `More for ${other.firstName} ${other.lastName}` }).click()
  const removed = page.waitForResponse(response => response.request().method() === "DELETE" && response.url().includes("/members/"))
  await page.getByRole("menuitem", { name: "Remove from workspace" }).click()
  expect((await removed).ok()).toBe(true)
  await expect(memberRow(page, other.username)).toHaveCount(0)

  for (const boardId of boardIds) {
    await page.goto(`/w/${workspaceId}/b/${boardId}?panel=people`)
    const people = page.getByRole("dialog", { name: "People" })
    await expect(people.getByRole("region", { name: /^Admins/ })).toBeVisible()
    await expect(people).not.toContainText(`@${other.username}`)
  }
})

test("a refused Remove lists every board's reason under the row, and the row comes back", async ({ page, context, clientIp }) => {
  const { other, workspaceId } = await seedWorkspace(page, context, clientIp)
  const reasons = [
    "Launch needs another admin before Ada Tester leaves it.",
    "Hiring needs another admin before Ada Tester leaves it.",
  ]
  await page.route(`**/api/v1/workspaces/${workspaceId}/members/*`, async route => route.request().method() === "DELETE"
    ? route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "This change breaks a membership rule",
          data: null,
          statusCode: 409,
          errors: reasons.map(message => ({ field: null, code: "lastAdmin", message })),
          traceId: "trace",
        }),
      })
    : route.fallback())

  await page.goto(`/w/${workspaceId}/settings/members`)
  await memberRow(page, other.username).getByRole("button", { name: `More for ${other.firstName} ${other.lastName}` }).click()
  await page.getByRole("menuitem", { name: "Remove from workspace" }).click()

  const row = memberRow(page, other.username)
  for (const reason of reasons) {
    await expect(row.getByRole("alert")).toContainText(reason)
  }
  await expect(row.getByRole("combobox")).toHaveText("Normal")
})

async function normalMember(page: Page, context: BrowserContext, browser: Browser, clientIp: string) {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  await seed.board(workspaceId, "Roadmap")
  const memberContext = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": clientIp },
  })
  const memberPage = await memberContext.newPage()
  const member = await signedInUser(memberPage)
  await seed.workspaceMember(workspaceId, member.username)
  return {
    workspaceId,
    memberContext,
    memberPage,
    member,
  }
}

test("a normal member sees no add form, no role menu, and no Invites item", async ({ page, context, browser, clientIp }) => {
  const { workspaceId, memberContext, memberPage, member } = await normalMember(page, context, browser, clientIp)

  await memberPage.goto(`/w/${workspaceId}/settings/members`)
  await expect(memberRow(memberPage, member.username)).toContainText("Normal")
  await expect(addForm(memberPage)).toHaveCount(0)
  await expect(memberPage.getByRole("combobox", { name: /^Role for/ })).toHaveCount(0)
  await expect(settingsNav(memberPage).getByRole("link", { name: "Invites" })).toHaveCount(0)
  await expect(settingsNav(memberPage).getByRole("link", { name: "Leave workspace" })).toBeVisible()
  await memberContext.close()
})

test("a normal member leaves and lands home without the workspace", async ({ page, context, browser, clientIp }) => {
  const { workspaceId, memberContext, memberPage } = await normalMember(page, context, browser, clientIp)
  const own = await seedAs(memberContext, clientIp)
  const ownId = await own.workspace("Side project")

  await memberPage.goto(`/w/${workspaceId}/settings/members`)
  await settingsNav(memberPage).getByRole("link", { name: "Leave workspace" }).click()
  await memberPage.getByRole("button", { name: "Leave workspace" }).click()

  await expect(memberPage).toHaveURL(`/w/${ownId}`)
  await expect(memberPage.getByRole("heading", { level: 1, name: "Side project" })).toBeVisible()
  await memberPage.goto(`/w/${workspaceId}`)
  await expect(memberPage.getByRole("heading", { name: "This workspace doesn't exist, or you can't see it." })).toBeVisible()
  await memberContext.close()
})

test("an admin saves a new name in General, and the sidebar shows it", async ({ page, context, clientIp }) => {
  const { workspaceId } = await seedWorkspace(page, context, clientIp)

  await page.goto(`/w/${workspaceId}/settings/general`)
  const form = page.getByRole("form", { name: "General" })
  const save = form.getByRole("button", { name: "Save" })
  await expect(save).toBeDisabled()
  await form.getByLabel("Name").fill("Platform")
  await form.getByLabel("Description").fill("Everything the platform team runs.")
  await save.click()

  await expect(page.getByText("Saved the workspace.")).toBeVisible()
  await expect(page.getByRole("button", { name: /switch workspace/ })).toContainText("Platform")
  await expect(page.getByRole("heading", { level: 1, name: "Platform" })).toBeVisible()
  await expect(save).toBeDisabled()

  await page.reload()
  await expect(form.getByLabel("Name")).toHaveValue("Platform")
  await expect(form.getByLabel("Description")).toHaveValue("Everything the platform team runs.")
})

test("a normal member reads General as text and sees no Delete workspace", async ({ page, context, browser, clientIp }) => {
  const { workspaceId, memberContext, memberPage } = await normalMember(page, context, browser, clientIp)

  await memberPage.goto(`/w/${workspaceId}/settings/general`)
  await expect(memberPage.getByRole("definition").filter({ hasText: /^Private/ })).toBeVisible()
  await expect(memberPage.getByRole("form", { name: "General" })).toHaveCount(0)
  await expect(settingsNav(memberPage).getByRole("link", { name: "Leave workspace" })).toBeVisible()
  await expect(settingsNav(memberPage).getByRole("link", { name: "Delete workspace" })).toHaveCount(0)
  await memberContext.close()
})

test("Delete workspace stays off while a board exists, and the pane links to it", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  await seed.archiveBoard(await seed.board(workspaceId, "Old launch"))

  await page.goto(`/w/${workspaceId}/settings/general`)
  await settingsNav(page).getByRole("link", { name: "Delete workspace" }).click()

  await expect(page).toHaveURL(`/w/${workspaceId}/settings/delete`)
  const boards = page.getByRole("list", { name: "Boards in this workspace" })
  await expect(boards.getByRole("link")).toHaveCount(2)
  await expect(boards.getByRole("link", { name: "Old launch" })).toBeVisible()
  await expect(boards.getByRole("link", { name: "Roadmap" })).toHaveAttribute("href", `/w/${workspaceId}/b/${boardId}`)
  await expect(page.getByText("Move or delete these boards first.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Delete workspace" })).toBeDisabled()
})

test("with no boards left, typing the name deletes the workspace and lands on /", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")

  await page.goto(`/w/${workspaceId}/settings/delete`)
  await expect(page.getByRole("list", { name: "Boards in this workspace" })).toContainText("Roadmap")
  await seed.archiveBoard(boardId)
  await seed.deleteBoard(boardId)
  await page.reload()

  const confirm = page.getByLabel("Type Product to confirm")
  const remove = page.getByRole("button", { name: "Delete workspace" })
  await confirm.fill("product")
  await expect(remove).toBeDisabled()
  await confirm.fill("Product")
  await remove.click()

  await expect(page).toHaveURL("/")
  await expect(page.getByText("Deleted Product.")).toBeVisible()
  await expect(page.getByRole("heading", { level: 1, name: "Nowhere to put a board yet" })).toBeVisible()
  await expect(page.getByRole("button", { name: /switch workspace/ })).not.toContainText("Product")
})
