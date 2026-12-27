import type { BrowserContext, Locator, Page } from "@playwright/test"
import { apiFailure, seedAs } from "./api"
import { signedInUser } from "./auth"
import { expect, test } from "./fixtures"

function list(page: Page, name: string) {
  return page.getByRole("main").getByRole("region", {
    name: new RegExp(`^${name} ,`),
  })
}

function cards(page: Page, listName: string) {
  return list(page, listName).locator("[data-slot=kanban-item]")
}

function listNames(page: Page) {
  return page.getByRole("main").getByRole("region").getByRole("heading", { level: 2 })
}

async function board(page: Page, context: BrowserContext, clientIp: string, lists: Record<string, string[]>) {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  const ids: Record<string, string> = { board: boardId }
  for (const [name, titles] of Object.entries(lists)) {
    ids[name] = await seed.list(boardId, name)
    for (const title of titles) {
      ids[title] = await seed.card(ids[name], { title })
    }
  }
  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await expect(listNames(page)).toHaveCount(Object.keys(lists).length)
  return ids
}

async function settled(page: Page) {
  return page.waitForResponse(response => response.request().method() === "PUT" && response.url().endsWith("/position"))
}

async function centre(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box)
    throw new Error("The drag target isn't on screen")
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, height: box.height }
}

/** dnd-kit's mouse sensor waits for 10px of travel, so the pointer moves in steps rather than jumping. */
async function pickUp(page: Page, source: Locator) {
  const from = await centre(source)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 15, from.y + 15, { steps: 5 })
}

async function drag(page: Page, source: Locator, target: Locator, edge: "top" | "bottom" | "centre" = "centre") {
  const to = await centre(target)
  const shift = { top: -to.height / 4, bottom: to.height / 4, centre: 0 }[edge]
  await pickUp(page, source)
  await page.mouse.move(to.x, to.y + shift, { steps: 20 })
  await page.mouse.move(to.x, to.y + shift + 1, { steps: 2 })
  await page.mouse.up()
}

async function moveThroughPanel(page: Page, title: string, listName: string, position: number) {
  await page.getByRole("button", { name: `Actions for ${title}` }).click()
  await page.getByRole("menuitem", { name: "Move…" }).click()
  const panel = page.getByRole("dialog", { name: `Move ${title}` })
  await panel.getByRole("combobox", { name: "List" }).click()
  await page.getByRole("option", { name: listName, exact: true }).click()
  await panel.getByRole("combobox", { name: "Position" }).click()
  await page.getByRole("option", {
    name: new RegExp(`^${position}`),
  }).click()
  await panel.getByRole("button", { name: "Move" }).click()
}

test("a dragged card keeps its new place within and across lists", async ({ page, context, clientIp }) => {
  await board(page, context, clientIp, {
    "To do": ["Fix login", "Write docs", "Ship it"],
    "Doing": ["Plan sprint"],
  })

  let reply = settled(page)
  await drag(page, cards(page, "To do").first(), cards(page, "To do").last(), "bottom")
  await expect(cards(page, "To do")).toHaveText([/Write docs/, /Ship it/, /Fix login/])
  await reply

  reply = settled(page)
  await drag(page, cards(page, "To do").first(), cards(page, "Doing").first(), "top")
  await expect(cards(page, "Doing")).toHaveText([/Write docs/, /Plan sprint/])
  await reply

  await page.reload()
  await expect(cards(page, "To do")).toHaveText([/Ship it/, /Fix login/])
  await expect(cards(page, "Doing")).toHaveText([/Write docs/, /Plan sprint/])
})

test("a drag starts from the board as it is, not as the last drag left it", async ({ page, context, clientIp }) => {
  await board(page, context, clientIp, {
    "To do": ["Fix login", "Write docs"],
    "Doing": ["Plan sprint"],
    "Later": [],
  })
  const reply = settled(page)
  await drag(page, cards(page, "To do").first(), cards(page, "Doing").first(), "top")
  await reply
  await page.getByRole("button", { name: "Actions for list Later" }).click()
  await page.getByRole("menuitem", { name: "Archive list" }).click()
  await expect(listNames(page)).toHaveText([/^To do/, /^Doing/])

  await pickUp(page, cards(page, "To do").first())

  await expect(page.getByText("Picked up Write docs in To do, position 1 of 1.")).toBeAttached()
  await expect(listNames(page)).toHaveText([/^To do/, /^Doing/])
  await page.mouse.up()
})

test("the move panel moves a card, and Undo puts it back", async ({ page, context, clientIp }) => {
  await board(page, context, clientIp, {
    "To do": ["Fix login", "Write docs", "Ship it"],
    "Doing": ["Plan sprint"],
  })

  let reply = settled(page)
  await moveThroughPanel(page, "Fix login", "To do", 3)
  await expect(cards(page, "To do")).toHaveText([/Write docs/, /Ship it/, /Fix login/])
  await reply

  reply = settled(page)
  await moveThroughPanel(page, "Fix login", "Doing", 1)
  await expect(cards(page, "Doing")).toHaveText([/Fix login/, /Plan sprint/])
  await reply

  reply = settled(page)
  await page.locator("[data-slot=toast]").filter({ hasText: "Moved Fix login to Doing" }).getByRole("button", { name: "Undo" }).click()
  await expect(cards(page, "To do")).toHaveText([/Write docs/, /Ship it/, /Fix login/])
  await expect(cards(page, "Doing")).toHaveText([/Plan sprint/])
  await reply

  await page.reload()
  await expect(cards(page, "To do")).toHaveText([/Write docs/, /Ship it/, /Fix login/])
  await expect(cards(page, "Doing")).toHaveText([/Plan sprint/])
})

test("a list moves by drag and by keyboard", async ({ page, context, clientIp }) => {
  await board(page, context, clientIp, { "To do": [], "Doing": [], "Done": [] })

  let reply = settled(page)
  await drag(page, page.getByRole("button", { name: "Drag list Done" }), list(page, "To do"))
  await expect(listNames(page)).toHaveText([/^Done/, /^To do/, /^Doing/])
  await reply

  reply = settled(page)
  const grip = page.getByRole("button", { name: "Drag list Done" })
  await grip.focus()
  await page.keyboard.press("Space")
  await expect(page.getByText("Picked up list Done, position 1 of 3.")).toBeAttached()
  await page.keyboard.press("ArrowRight")
  await expect(page.getByText("List Done is over position 2 of 3.")).toBeAttached()
  await page.keyboard.press("Space")
  await expect(listNames(page)).toHaveText([/^To do/, /^Done/, /^Doing/])
  await reply

  await page.reload()
  await expect(listNames(page)).toHaveText([/^To do/, /^Done/, /^Doing/])
})

test("a refused move flies the card back and says where it went", async ({ page, context, clientIp }) => {
  const ids = await board(page, context, clientIp, {
    "To do": ["Fix login"],
    "Doing": ["Plan sprint"],
  })
  await page.route(`**/api/v1/cards/${ids["Fix login"]}/position`, async route =>
    route.fulfill(apiFailure(409, "List is archived.", "archived")))

  const refetch = page.waitForResponse(response => response.request().method() === "GET" && response.url().endsWith(`/api/v1/boards/${ids.board}`))
  await drag(page, cards(page, "To do").first(), cards(page, "Doing").first(), "top")

  await expect(page.getByText("Couldn't move Fix login. It's back in To do.")).toBeVisible()
  await refetch
  await expect(cards(page, "To do")).toHaveText([/Fix login/])
  await expect(cards(page, "Doing")).toHaveText([/Plan sprint/])
})

test("two quick moves of one card both apply, and the last one wins", async ({ page, context, clientIp }) => {
  const ids = await board(page, context, clientIp, {
    "To do": ["Fix login"],
    "Doing": [],
    "Done": [],
  })
  const sent: unknown[] = []
  let held = false
  await page.route(`**/api/v1/cards/${ids["Fix login"]}/position`, async (route) => {
    sent.push(route.request().postDataJSON())
    if (!held) {
      held = true
      await new Promise(resolve => setTimeout(resolve, 1500))
    }
    await route.continue()
  })

  await moveThroughPanel(page, "Fix login", "Doing", 1)
  await expect(cards(page, "Doing")).toHaveText([/Fix login/])
  const last = settled(page)
  await moveThroughPanel(page, "Fix login", "Done", 1)
  await expect(cards(page, "Done")).toHaveText([/Fix login/])
  await last
  await expect.poll(() => sent).toEqual([
    { listId: ids.Doing },
    { listId: ids.Done },
  ])

  await page.reload()
  await expect(cards(page, "Done")).toHaveText([/Fix login/])
  await expect(cards(page, "Doing")).toHaveCount(0)
})
