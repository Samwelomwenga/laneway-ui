import type { BrowserContext, Page } from "@playwright/test"
import { tz } from "@date-fns/tz"
import { format, setDate } from "date-fns"
import { apiFailure, seedAs, seedAsNewUser } from "./api"
import { newUser, signedInUser, signIn } from "./auth"
import { expect, test } from "./fixtures"

test.use({ timezoneId: "UTC" })

const UNKNOWN_CARD_ID = "00000000-0000-4000-8000-000000000000"

function cardButton(page: Page, title: string) {
  return page.getByRole("main").getByRole("button", { name: title, exact: true })
}

function the28th(timeZone: string) {
  const day = setDate(new Date(), 28, {
    in: tz(timeZone),
  })
  return {
    calendarLabel: new RegExp(format(day, "MMMM do, yyyy")),
    dueText: new RegExp(`^${format(day, "MMM d, yyyy")}`),
  }
}

async function pickThe28th(page: Page, dialog: ReturnType<Page["getByRole"]>, timeZone: string) {
  const { calendarLabel, dueText } = the28th(timeZone)
  await dialog.getByRole("button", { name: "Set a due date" }).click()
  await page.getByRole("dialog", { name: "Due date" }).getByRole("button", { name: calendarLabel }).click()
  await expect(dialog.getByRole("button", { name: dueText })).toBeVisible()
  return dueText
}

async function boardWithCard(page: Page, context: BrowserContext, clientIp: string) {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  const listId = await seed.list(boardId, "To do")
  const cardId = await seed.card(listId, { title: "Fix login" })
  const boardUrl = `/w/${workspaceId}/b/${boardId}`
  return {
    seed,
    boardId,
    boardUrl,
    cardUrl: `${boardUrl}/c/${cardId}`,
    cardId,
  }
}

test("a card opened from the board saves its title, description, and due date", async ({ page, context, clientIp }) => {
  const { boardUrl, cardUrl } = await boardWithCard(page, context, clientIp)
  await page.goto(boardUrl)

  await cardButton(page, "Fix login").click()
  await expect(page).toHaveURL(cardUrl)
  const title = page.getByRole("dialog", { name: "Fix login" }).getByRole("textbox", { name: "Card title" })
  await title.fill("Fix the login loop")
  await title.press("Enter")

  const dialog = page.getByRole("dialog", { name: "Fix the login loop" })
  await dialog.getByRole("button", { name: "Add a description" }).click()
  await dialog.getByRole("textbox", { name: "Description" }).fill("Users bounce back to sign-in.")
  await dialog.getByRole("button", { name: "Save" }).click()
  await expect(dialog.getByText("Users bounce back to sign-in.")).toBeVisible()
  const dueText = await pickThe28th(page, dialog, "UTC")

  await dialog.getByRole("button", { name: "Close" }).click()
  await expect(page).toHaveURL(boardUrl)
  await expect(cardButton(page, "Fix the login loop")).toBeFocused()

  await page.reload()
  await cardButton(page, "Fix the login loop").click()
  await expect(dialog.getByText("Users bounce back to sign-in.")).toBeVisible()
  await expect(dialog.getByRole("button", { name: dueText })).toBeVisible()
})

test("a hard load shows the board under the dialog, and closing replaces to the board", async ({ page, context, clientIp }) => {
  const { boardUrl, cardUrl } = await boardWithCard(page, context, clientIp)

  await page.goto(cardUrl)

  const dialog = page.getByRole("dialog", { name: "Fix login" })
  await expect(dialog).toBeVisible()
  await expect(page.locator("[data-slot=kanban-item]", { hasText: "Fix login" })).toBeAttached()
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(boardUrl)

  await page.goBack()
  await expect(page).not.toHaveURL(cardUrl)
})

test("labels toggle on a card, and the board's labels create, rename, and delete", async ({ page, context, clientIp }) => {
  const { seed, boardId, cardUrl } = await boardWithCard(page, context, clientIp)
  await seed.label(boardId, { name: "Bug", color: "Red" })
  await page.goto(cardUrl)
  const dialog = page.getByRole("dialog", { name: "Fix login" })

  await dialog.getByRole("combobox", { name: "Labels" }).click()
  await page.getByRole("option", { name: /Bug/ }).click()
  await expect(dialog.getByRole("button", { name: "Remove Bug" })).toBeVisible()
  await page.reload()
  await dialog.getByRole("button", { name: "Remove Bug" }).click()
  await expect(dialog.getByRole("button", { name: "Remove Bug" })).toHaveCount(0)
  await page.reload()
  await expect(dialog.getByRole("combobox", { name: "Labels" })).toBeVisible()
  await expect(dialog.getByRole("button", { name: "Remove Bug" })).toHaveCount(0)

  await dialog.getByRole("button", { name: "Edit labels" }).click()
  const editor = page.getByRole("dialog", { name: "Board labels" })
  const name = editor.getByRole("textbox", { name: "Name", exact: true })
  await name.fill("Bug")
  await editor.getByRole("button", { name: "Create label" }).click()
  await expect(editor.getByText("This board already has a label with this name.")).toBeVisible()

  await name.fill("Urgent")
  await editor.getByRole("button", { name: "Create label" }).click()
  const urgent = editor.getByRole("textbox", { name: "Name of the label Urgent" })
  await expect(urgent).toHaveValue("Urgent")
  await urgent.fill("Blocker")
  await urgent.press("Enter")
  await expect(editor.getByRole("textbox", { name: "Name of the label Blocker" })).toHaveValue("Blocker")
  await editor.getByRole("button", { name: "Delete the label Blocker" }).click()
  await expect(editor.getByRole("textbox", { name: "Name of the label Blocker" })).toHaveCount(0)

  await page.reload()
  await dialog.getByRole("button", { name: "Edit labels" }).click()
  await expect(editor.getByRole("textbox", { name: "Name of the label Bug" })).toBeVisible()
  await expect(editor.getByRole("textbox", { name: /Blocker|Urgent/ })).toHaveCount(0)
})

test.describe("in a browser west of the profile's zone", () => {
  test.use({ timezoneId: "America/Los_Angeles" })

  test("a picked due date shows the same day after a reload", async ({ page, clientIp }) => {
    const user = newUser()
    const seed = await seedAsNewUser(user, clientIp, "Pacific/Kiritimati")
    const workspaceId = await seed.workspace("Product")
    const boardId = await seed.board(workspaceId, "Roadmap")
    const listId = await seed.list(boardId, "To do")
    const cardId = await seed.card(listId, { title: "Fix login" })
    await page.goto("/sign-in")
    await signIn(page, user)
    await expect(page).not.toHaveURL(/\/sign-in/)

    await page.goto(`/w/${workspaceId}/b/${boardId}/c/${cardId}`)
    const dialog = page.getByRole("dialog", { name: "Fix login" })
    const dueText = await pickThe28th(page, dialog, "America/Los_Angeles")

    await page.reload()
    await expect(dialog.getByRole("button", { name: dueText })).toBeVisible()
  })
})

test("an unknown card shows the edge, and its button closes the dialog", async ({ page, context, clientIp }) => {
  const { boardUrl } = await boardWithCard(page, context, clientIp)

  await page.goto(`${boardUrl}/c/${UNKNOWN_CARD_ID}`)

  const dialog = page.getByRole("dialog", { name: "No card here" })
  await expect(dialog).toContainText("It may have been deleted, or it lives on another board.")
  await dialog.getByRole("button", { name: "Back to the board" }).click()
  await expect(page).toHaveURL(boardUrl)
})

test("a failed title edit rolls back and says so", async ({ page, context, clientIp }) => {
  const { cardId, cardUrl } = await boardWithCard(page, context, clientIp)
  await page.route(`**/api/v1/cards/${cardId}`, async route => route.request().method() === "PUT"
    ? route.fulfill(apiFailure(500, "Boom", "unexpected"))
    : route.fallback())
  await page.goto(cardUrl)

  const title = page.getByRole("dialog", { name: "Fix login" }).getByRole("textbox", { name: "Card title" })
  await title.fill("Fix the login loop")
  await title.press("Enter")

  await expect(page.locator("[data-slot=toast]").filter({ hasText: "Couldn't save Fix login." })).toBeVisible()
  await expect(title).toHaveValue("Fix login")
  await expect(page.locator("[data-slot=kanban-item]", { hasText: "Fix login" })).toBeAttached()
})

test("an observer reads the card with no edit controls", async ({ page, clientIp }) => {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Shared board", "Private")
  const listId = await owner.list(boardId, "To do")
  const labelId = await owner.label(boardId, { name: "Bug", color: "Red" })
  const cardId = await owner.card(listId, {
    title: "Fix login",
    description: "Users bounce back.",
    labelIds: [labelId],
  })
  await owner.boardMember(boardId, user.username, "Observer")

  await page.goto(`/w/${workspaceId}/b/${boardId}/c/${cardId}`)

  const dialog = page.getByRole("dialog", { name: "Fix login" })
  await expect(dialog.getByText("Users bounce back.")).toBeVisible()
  await expect(dialog.getByText("Bug")).toBeVisible()
  await expect(dialog.getByRole("textbox")).toHaveCount(0)
  await expect(dialog.getByRole("combobox")).toHaveCount(0)
  await expect(dialog.getByRole("button", { name: /description|due date|Move|Edit labels/ })).toHaveCount(0)
})
