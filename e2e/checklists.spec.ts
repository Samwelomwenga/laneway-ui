import type { BrowserContext, Locator, Page } from "@playwright/test"
import { apiFailure, seedAs, seedAsNewUser } from "./api"
import { newUser, signedInUser } from "./auth"
import { expect, test } from "./fixtures"

type Checklists = Record<string, [name: string, checked: boolean][]>

async function cardWithChecklists(page: Page, context: BrowserContext, clientIp: string, checklists: Checklists = {}) {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  const listId = await seed.list(boardId, "To do")
  const cardId = await seed.card(listId, { title: "Fix login" })
  const ids: Record<string, string> = {}
  for (const [name, items] of Object.entries(checklists)) {
    ids[name] = await seed.checklist(cardId, name, items)
  }
  const boardUrl = `/w/${workspaceId}/b/${boardId}`
  return {
    seed,
    ids,
    boardUrl,
    cardUrl: `${boardUrl}/c/${cardId}`,
  }
}

function detail(page: Page) {
  return page.getByRole("dialog", { name: "Fix login" })
}

function checklist(page: Page, name: string) {
  return detail(page).getByRole("region", { name, exact: true })
}

async function addItem(section: Locator, name: string) {
  const composer = section.getByRole("textbox", { name: "Check item name" })
  if (!await composer.isVisible())
    await section.getByRole("button", { name: "Add a check item" }).click()
  await composer.fill(name)
  await composer.press("Enter")
  await expect(section.getByRole("checkbox", { name })).toBeEnabled()
}

async function replies(page: Page, count: number, method: string, path: RegExp) {
  let seen = 0
  return page.waitForResponse((response) => {
    if (response.request().method() === method && path.test(new URL(response.url()).pathname))
      seen++
    return seen === count
  })
}

test("two new checklists take items, and the face badge counts both", async ({ page, context, clientIp }) => {
  const { boardUrl, cardUrl } = await cardWithChecklists(page, context, clientIp)
  await page.goto(cardUrl)
  const dialog = detail(page)

  await dialog.getByRole("button", { name: "Add checklist" }).click()
  const name = dialog.getByRole("textbox", { name: "Checklist name" })
  await expect(name).toHaveValue("Checklist")
  await name.press("Enter")
  await expect(checklist(page, "Checklist")).toBeVisible()

  await dialog.getByRole("button", { name: "Add checklist" }).click()
  await name.fill("Launch")
  await name.press("Enter")

  await checklist(page, "Checklist").getByRole("button", { name: "Rename Checklist" }).click()
  const rename = dialog.getByRole("textbox", { name: "Checklist name" })
  await rename.fill("Design")
  await rename.press("Enter")
  const design = checklist(page, "Design")
  await expect(design).toBeVisible()

  await addItem(design, "Sketch the screen")
  await addItem(design, "Review copy")
  const launch = checklist(page, "Launch")
  await addItem(launch, "Flip the flag")
  const toggles = replies(page, 2, "PUT", /\/checked$/)
  await design.getByRole("checkbox", { name: "Sketch the screen" }).click()
  await expect(design.getByRole("checkbox", { name: "Sketch the screen" })).toBeChecked()
  await launch.getByRole("checkbox", { name: "Flip the flag" }).click()
  await expect(launch.getByRole("checkbox", { name: "Flip the flag" })).toBeChecked()
  await expect(design.getByText("1 of 2 checked")).toBeVisible()
  await toggles

  await dialog.getByRole("button", { name: "Close" }).click()
  await expect(page).toHaveURL(boardUrl)
  await expect(page.getByRole("main").getByText("Checklist, 2 of 3 checked")).toBeAttached()
  await page.reload()
  await expect(page.getByRole("main").getByText("Checklist, 2 of 3 checked")).toBeAttached()
  await page.goto(cardUrl)
  await expect(checklist(page, "Design").getByRole("checkbox", { name: "Sketch the screen" })).toBeChecked()
  await expect(checklist(page, "Launch").getByRole("checkbox", { name: "Flip the flag" })).toBeChecked()
})

async function expectItems(section: Locator, names: string[]) {
  const boxes = section.getByRole("checkbox")
  await expect(boxes).toHaveCount(names.length)
  for (const [index, name] of names.entries()) {
    await expect(boxes.nth(index)).toHaveAccessibleName(name)
  }
}

function headings(page: Page) {
  return detail(page)
    .getByRole("region")
    .filter({
      has: page.getByRole("button", { name: /^Drag checklist / }),
    })
    .getByRole("heading", { level: 3 })
}

async function box(locator: Locator) {
  const found = await locator.boundingBox()
  if (!found)
    throw new Error("The drag target isn't on screen")
  return found
}

const PAST_DRAG_THRESHOLD = 15

async function dragTo(page: Page, source: Locator, target: Locator, inset: number) {
  await target.scrollIntoViewIfNeeded()
  await source.scrollIntoViewIfNeeded()
  const column = detail(page).locator("[data-slot=scroll-area-viewport]").first()
  const scrollTop = async () => column.evaluate(element => element.scrollTop)
  const from = await box(source)
  const to = await box(target)
  const scrolledFrom = await scrollTop()
  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 }
  const x = to.x + to.width / 2
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + PAST_DRAG_THRESHOLD, start.y + PAST_DRAG_THRESHOLD, { steps: 5 })
  await page.mouse.move(x, to.y + inset, { steps: 20 })
  let scrolledTo = Number.NaN
  await expect.poll(async () => {
    const now = await scrollTop()
    const settled = now === scrolledTo
    scrolledTo = now
    return settled
  }, {
    intervals: [100],
  }).toBe(true)
  const y = to.y - (scrolledTo - scrolledFrom) + inset
  await page.mouse.move(x, y, { steps: 2 })
  await page.mouse.move(x, y + 1, { steps: 2 })
  await page.mouse.up()
}

const ITEM_MOVE = /\/check-items\/[^/]+\/position$/

const CHECKLIST_MOVE = /\/checklists\/[^/]+\/position$/

test.describe("in a window tall enough that the dialog doesn't scroll", () => {
  test.use({
    viewport: { width: 1280, height: 1200 },
  })

  test("a check item moves to the other checklist by drag and by its menu", async ({ page, context, clientIp }) => {
    const { cardUrl } = await cardWithChecklists(page, context, clientIp, {
      Design: [
        ["Sketch the screen", false],
        ["Review copy", false],
      ],
      Launch: [
        ["Flip the flag", false],
      ],
    })
    await page.goto(cardUrl)
    const design = checklist(page, "Design")
    const launch = checklist(page, "Launch")

    let moved = replies(page, 1, "PUT", ITEM_MOVE)
    await dragTo(page, design.getByRole("button", { name: "Drag Sketch the screen" }), launch.getByRole("listitem").filter({ hasText: "Flip the flag" }), 30)
    await expectItems(launch, ["Flip the flag", "Sketch the screen"])
    await moved

    moved = replies(page, 1, "PUT", ITEM_MOVE)
    await design.getByRole("button", { name: "Actions for Review copy" }).click()
    await page.getByRole("menuitem", { name: "Launch" }).click()
    await expectItems(design, [])
    await moved

    await page.reload()
    await expectItems(launch, ["Flip the flag", "Sketch the screen", "Review copy"])
  })

  test("a check item added after a drag stays through the next one", async ({ page, context, clientIp }) => {
    const { cardUrl } = await cardWithChecklists(page, context, clientIp, {
      Design: [
        ["Sketch the screen", false],
        ["Review copy", false],
      ],
      Launch: [
        ["Flip the flag", false],
      ],
    })
    await page.goto(cardUrl)
    const design = checklist(page, "Design")
    const moved = replies(page, 1, "PUT", ITEM_MOVE)
    await dragTo(page, design.getByRole("button", { name: "Drag Sketch the screen" }), checklist(page, "Launch").getByRole("listitem").filter({ hasText: "Flip the flag" }), 30)
    await moved
    await addItem(design, "Pick the colors")

    const grip = await box(design.getByRole("button", { name: "Drag Review copy" }))
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
    await page.mouse.down()
    await page.mouse.move(grip.x + grip.width / 2 + PAST_DRAG_THRESHOLD, grip.y + grip.height / 2, { steps: 5 })

    await expect(page.getByText("Picked up Review copy in Design, position 1 of 2.")).toBeAttached()
    await expect(design.getByRole("checkbox", { name: "Pick the colors" })).toBeVisible()
    await page.mouse.up()
  })

  test("checklists reorder by grip and by menu", async ({ page, context, clientIp }) => {
    const { cardUrl } = await cardWithChecklists(page, context, clientIp, {
      Design: [
        ["Sketch the screen", false],
      ],
      Build: [],
      Launch: [
        ["Flip the flag", false],
      ],
    })
    await page.goto(cardUrl)
    await expect(headings(page)).toHaveText(["Design", "Build", "Launch"])

    let moved = replies(page, 1, "PUT", CHECKLIST_MOVE)
    await dragTo(page, detail(page).getByRole("button", { name: "Drag checklist Launch" }), checklist(page, "Design"), 4)
    await expect(headings(page)).toHaveText(["Launch", "Design", "Build"])
    await moved

    moved = replies(page, 1, "PUT", CHECKLIST_MOVE)
    await detail(page).getByRole("button", { name: "Actions for checklist Build" }).click()
    await page.getByRole("menuitem", { name: "Move up" }).click()
    await expect(headings(page)).toHaveText(["Launch", "Build", "Design"])
    await moved

    await page.reload()
    await expect(headings(page)).toHaveText(["Launch", "Build", "Design"])
  })
})

function face(page: Page) {
  return page.locator("[data-slot=kanban-item]", { hasText: "Fix login" })
}

test("a checklist archives, restores, and deletes after a confirm", async ({ page, context, clientIp }) => {
  const { cardUrl } = await cardWithChecklists(page, context, clientIp, {
    Design: [
      ["Sketch the screen", true],
      ["Review copy", false],
    ],
    Launch: [
      ["Flip the flag", false],
    ],
  })
  await page.goto(cardUrl)
  const dialog = detail(page)
  await expect(face(page)).toContainText("1/3")

  let written = replies(page, 1, "PUT", /\/archived$/)
  await dialog.getByRole("button", { name: "Actions for checklist Design" }).click()
  await page.getByRole("menuitem", { name: "Archive checklist" }).click()
  await expect(checklist(page, "Design")).toHaveCount(0)
  await expect(face(page)).toContainText("0/1")
  await written

  const archived = dialog.getByText("Archived checklists (1)")
  await archived.click()
  written = replies(page, 1, "PUT", /\/archived$/)
  await dialog.getByRole("button", { name: "Restore Design" }).click()
  await expect(checklist(page, "Design")).toBeVisible()
  await expect(face(page)).toContainText("1/3")
  await written

  written = replies(page, 1, "PUT", /\/archived$/)
  await dialog.getByRole("button", { name: "Actions for checklist Design" }).click()
  await page.getByRole("menuitem", { name: "Archive checklist" }).click()
  await written
  await page.reload()
  await dialog.getByText("Archived checklists (1)").click()
  await dialog.getByRole("button", { name: "Delete Design" }).click()
  const confirm = page.getByRole("dialog", { name: "Delete Design?" })
  await expect(confirm).toContainText("Its 2 check items go with it. You can't undo this.")
  const deleted = replies(page, 1, "DELETE", /\/checklists\/[^/]+$/)
  await confirm.getByRole("button", { name: "Delete checklist" }).click()
  await expect(confirm).toBeHidden()
  await expect(dialog.getByText(/Archived checklists/)).toHaveCount(0)
  await deleted

  await page.reload()
  await expect(checklist(page, "Launch")).toBeVisible()
  await expect(checklist(page, "Design")).toHaveCount(0)
  await expect(dialog.getByText(/Archived checklists/)).toHaveCount(0)
})

test("a failed toggle rolls back the item and the badge", async ({ page, context, clientIp }) => {
  const { cardUrl } = await cardWithChecklists(page, context, clientIp, {
    Design: [
      ["Sketch the screen", false],
      ["Review copy", true],
    ],
  })
  const { promise: held, resolve: release } = Promise.withResolvers<void>()
  await page.route("**/api/v1/check-items/*/checked", async (route) => {
    await held
    await route.fulfill(apiFailure(500, "Boom", "unexpected"))
  })
  await page.goto(cardUrl)
  const design = checklist(page, "Design")
  await expect(face(page)).toContainText("1/2")

  await design.getByRole("checkbox", { name: "Sketch the screen" }).click()
  await expect(design.getByRole("checkbox", { name: "Sketch the screen" })).toBeChecked()
  await expect(face(page)).toContainText("2/2")
  release()

  await expect(page.locator("[data-slot=toast]").filter({ hasText: "Couldn't check Sketch the screen." })).toBeVisible()
  await expect(design.getByRole("checkbox", { name: "Sketch the screen" })).not.toBeChecked()
  await expect(design.getByText("1 of 2 checked")).toBeVisible()
  await expect(face(page)).toContainText("1/2")
})

test("an observer reads every open checklist by name with no controls", async ({ page, clientIp }) => {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Shared board", "Private")
  const listId = await owner.list(boardId, "To do")
  const cardId = await owner.card(listId, { title: "Fix login" })
  await owner.checklist(cardId, "Design", [
    ["Sketch the screen", true],
  ])
  await owner.checklist(cardId, "Launch", [])
  const old = await owner.checklist(cardId, "First draft", [
    ["Record a video", false],
  ])
  await owner.archiveChecklist(old)
  await owner.boardMember(boardId, user.username, "Observer")

  await page.goto(`/w/${workspaceId}/b/${boardId}/c/${cardId}`)

  const dialog = detail(page)
  await expect(checklist(page, "Design")).toContainText("Sketch the screen")
  await expect(checklist(page, "Design")).toContainText("1 of 1 checked")
  await expect(checklist(page, "Launch")).toBeVisible()
  await expect(dialog.getByRole("checkbox")).toHaveCount(0)
  await expect(dialog.getByRole("button", { name: /checklist|check item|Rename|Drag/ })).toHaveCount(0)
  await expect(dialog.getByText("First draft")).toHaveCount(0)
  await expect(dialog.getByText(/Archived checklists/)).toHaveCount(0)
})
