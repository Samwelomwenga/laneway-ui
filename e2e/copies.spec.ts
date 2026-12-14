import type { BrowserContext, Page } from "@playwright/test"
import { apiFailure, seedAs, seedAsNewUser } from "./api"
import { newUser, signedInUser } from "./auth"
import { expect, test } from "./fixtures"

function list(page: Page, name: string) {
  return page.getByRole("main").getByRole("region", {
    name: new RegExp(`^${name} ,`),
  })
}

function cards(page: Page, listName: string) {
  return list(page, listName).locator("[data-slot=kanban-item]")
}

function card(page: Page, title: string) {
  return page.locator("[data-slot=kanban-item]").filter({
    has: page.getByRole("button", { name: `Actions for ${title}`, exact: true }),
  })
}

async function board(page: Page, context: BrowserContext, clientIp: string) {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  const todo = await seed.list(boardId, "To do")
  const doing = await seed.list(boardId, "Doing")
  const cardId = await seed.card(todo, { title: "Fix login" })
  await seed.checklist(cardId, "Steps", [
    ["Reproduce", true],
    ["Patch", false],
  ])
  await seed.card(doing, { title: "Plan sprint" })
  await seed.card(doing, { title: "Ship it" })
  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await expect(cards(page, "Doing")).toHaveCount(2)
  return { workspaceId, boardId, cardId }
}

async function openCopyFromFace(page: Page, title: string) {
  await page.getByRole("button", { name: `Actions for ${title}` }).click()
  await page.getByRole("menuitem", { name: "Copy…" }).click()
  return page.getByRole("dialog", { name: `Copy ${title}` })
}

async function copied(page: Page) {
  return page.waitForResponse(response => response.request().method() === "POST" && response.url().endsWith("/copies"))
}

test("a copy lands in the chosen list and position with its checklist", async ({ page, context, clientIp }) => {
  await board(page, context, clientIp)

  const dialog = await openCopyFromFace(page, "Fix login")
  await expect(dialog.getByRole("textbox", { name: "Title" })).toHaveValue("Fix login copy")
  for (const part of ["Labels", "Checklists", "Attachments"])
    await expect(dialog.getByRole("checkbox", { name: part })).toBeChecked()
  await dialog.getByRole("combobox", { name: "List" }).click()
  await page.getByRole("option", { name: "Doing", exact: true }).click()
  await dialog.getByRole("combobox", { name: "Position" }).click()
  await page.getByRole("option", { name: "2", exact: true }).click()
  const reply = copied(page)
  await dialog.getByRole("button", { name: "Copy" }).click()
  expect((await reply).status()).toBe(201)

  await expect(dialog).toBeHidden()
  const expected = [/Plan sprint/, /Fix login copy/, /Ship it/]
  await expect(cards(page, "Doing")).toHaveText(expected)
  await expect(card(page, "Fix login copy").getByText("Checklist, 1 of 2 checked")).toBeAttached()
  await expect(cards(page, "To do")).toHaveText([/Fix login/])

  await page.reload()
  await expect(cards(page, "Doing")).toHaveText(expected)
  await expect(card(page, "Fix login copy").getByText("Checklist, 1 of 2 checked")).toBeAttached()
})

test("a copy from the card dialog without checklists lands right after the card with none", async ({ page, context, clientIp }) => {
  await board(page, context, clientIp)

  await page.getByRole("main").getByRole("button", { name: "Fix login", exact: true }).click()
  const detail = page.getByRole("dialog", { name: "Fix login" })
  await detail.getByRole("button", { name: "Copy…" }).click()
  const dialog = page.getByRole("dialog", { name: "Copy Fix login" })
  await dialog.getByRole("textbox", { name: "Title" }).fill("Fix signup")
  await dialog.getByRole("checkbox", { name: "Checklists" }).click()
  const reply = copied(page)
  await dialog.getByRole("button", { name: "Copy" }).click()
  const request = (await reply).request()
  expect(request.postDataJSON()).toMatchObject({
    title: "Fix signup",
    keep: ["labels", "attachments"],
  })

  await expect(dialog).toBeHidden()
  await expect(detail).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(detail).toBeHidden()
  await expect(cards(page, "To do")).toHaveText([/Fix login/, /Fix signup/])
  await expect(card(page, "Fix login").getByText(/^Checklist,/)).toBeAttached()
  await expect(card(page, "Fix signup").getByText(/^Checklist,/)).toHaveCount(0)
})

test("a limit refusal shows the API's message and keeps the dialog open", async ({ page, context, clientIp }) => {
  const { cardId } = await board(page, context, clientIp)
  const message = "The board has reached its limit of 5000 open cards."
  await page.route(`**/api/v1/cards/${cardId}/copies`, async route => route.fulfill(apiFailure(409, message, "limitReached")))

  const dialog = await openCopyFromFace(page, "Fix login")
  await dialog.getByRole("button", { name: "Copy" }).click()

  await expect(dialog.getByRole("alert")).toHaveText(message)
  await expect(dialog.getByRole("button", { name: "Copy" })).toBeEnabled()
  await expect(dialog).toBeVisible()
})

test("an unexpected failure says the card wasn't copied", async ({ page, context, clientIp }) => {
  const { cardId } = await board(page, context, clientIp)
  await page.route(`**/api/v1/cards/${cardId}/copies`, async route => route.fulfill(apiFailure(500, "Boom", "unexpected")))

  const dialog = await openCopyFromFace(page, "Fix login")
  await dialog.getByRole("button", { name: "Copy" }).click()

  await expect(dialog.getByRole("alert")).toHaveText("Couldn't copy the card.")
  await expect(dialog).toBeVisible()
})

test("an observer sees no Copy… on the face or in the card dialog", async ({ page, clientIp }) => {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Shared board", "Private")
  const listId = await owner.list(boardId, "To do")
  const cardId = await owner.card(listId, { title: "Fix login" })
  await owner.boardMember(boardId, user.username, "Observer")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await page.getByRole("button", { name: "Actions for Fix login" }).click()
  await expect(page.getByRole("menuitem", { name: "Copy link" })).toBeVisible()
  await expect(page.getByRole("menuitem", { name: "Copy…" })).toHaveCount(0)
  await page.keyboard.press("Escape")

  await page.goto(`/w/${workspaceId}/b/${boardId}/c/${cardId}`)
  const detail = page.getByRole("dialog", { name: "Fix login" })
  await expect(detail.getByText("In the To do list")).toBeVisible()
  await expect(detail.getByRole("button", { name: "Copy…" })).toHaveCount(0)
})

const JOB_FINISH_MS = 30_000

function toast(page: Page, text: string) {
  return page.locator("[data-slot=toast]").filter({ hasText: text })
}

function listNames(page: Page) {
  return page.getByRole("main").getByRole("heading", { level: 2 })
}

async function listBoard(page: Page, context: BrowserContext, clientIp: string) {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  const todo = await seed.list(boardId, "To do")
  await seed.list(boardId, "Doing")
  for (const title of ["Fix login", "Plan sprint", "Ship it"])
    await seed.card(todo, { title })
  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await expect(cards(page, "To do")).toHaveCount(3)
  return { seed, workspaceId, boardId }
}

async function openListCopy(page: Page, name: string) {
  await page.getByRole("button", { name: `Actions for list ${name}` }).click()
  await page.getByRole("menuitem", { name: "Copy list…" }).click()
  return page.getByRole("dialog", { name: `Copy ${name}` })
}

async function listCopyStarted(page: Page) {
  return page.waitForResponse(response => response.request().method() === "POST" && response.url().includes("/lists/") && response.url().endsWith("/copies"))
}

type JobError = { field: string | null, code: string, message: string }

function copyJob(status: string, errors: JobError[] | null = null) {
  return {
    id: "00000000-0000-4000-8000-0000000000c1",
    kind: "List",
    sourceId: "00000000-0000-4000-8000-0000000000c2",
    boardId: "00000000-0000-4000-8000-0000000000c3",
    destinationId: "00000000-0000-4000-8000-0000000000c3",
    status,
    resultId: null,
    errors,
    createdAt: "2026-12-13T10:00:00Z",
    createdBy: "00000000-0000-4000-8000-0000000000c4",
    startedAt: "2026-12-13T10:00:01Z",
    finishedAt: null,
  }
}

test("a list copied into its own board lands at the end with its cards", async ({ page, context, clientIp }) => {
  await listBoard(page, context, clientIp)

  const dialog = await openListCopy(page, "To do")
  await expect(dialog.getByText("3 cards. A big list can take a while, so the copy runs in the background.")).toBeVisible()
  await expect(dialog.getByRole("textbox", { name: "Name" })).toHaveValue("To do copy")
  await expect(dialog.getByRole("combobox", { name: "Board" })).toHaveText("Roadmap (this board)")
  for (const part of ["Labels", "Checklists", "Attachments"])
    await expect(dialog.getByRole("checkbox", { name: part })).toBeChecked()
  const reply = listCopyStarted(page)
  await dialog.getByRole("button", { name: "Copy" }).click()
  expect((await reply).status()).toBe(202)

  await expect(dialog).toBeHidden()
  await expect(toast(page, "Copying To do copy…")).toBeVisible()
  await expect(toast(page, "List copied")).toBeVisible({ timeout: JOB_FINISH_MS })
  await expect(listNames(page)).toHaveText([/^To do,/, /^Doing,/, /^To do copy,/])
  await expect(cards(page, "To do copy")).toHaveText([/Fix login/, /Plan sprint/, /Ship it/])

  await toast(page, "List copied").getByRole("button", { name: "Show list" }).click()
  await expect(page.getByRole("button", { name: "Actions for list To do copy" })).toBeFocused()
})

test("a list copied into another board opens there at the end", async ({ page, context, clientIp }) => {
  const { seed, workspaceId } = await listBoard(page, context, clientIp)
  const launchId = await seed.board(workspaceId, "Launch")
  await seed.list(launchId, "Backlog")
  await page.reload()
  await expect(page.getByRole("link", { name: "Launch" })).toBeVisible()

  const dialog = await openListCopy(page, "To do")
  await dialog.getByRole("textbox", { name: "Name" }).fill("")
  await dialog.getByRole("combobox", { name: "Board" }).click()
  await page.getByRole("option", { name: "Launch", exact: true }).click()
  const copy = dialog.getByRole("button", { name: "Copy" })
  await expect(copy).toBeEnabled()
  const reply = listCopyStarted(page)
  await copy.click()
  expect((await reply).request().postDataJSON()).toEqual({
    boardId: launchId,
    keep: ["labels", "checklists", "attachments"],
  })

  await expect(toast(page, "Copying To do…")).toBeVisible()
  await toast(page, "List copied").getByRole("button", { name: "Open board" }).click({ timeout: JOB_FINISH_MS })
  await expect(page).toHaveURL(`/w/${workspaceId}/b/${launchId}`)
  await expect(listNames(page)).toHaveText([/^Backlog,/, /^To do,/])
  await expect(cards(page, "To do")).toHaveCount(3)
})

test("an archived board isn't offered as a list copy destination", async ({ page, context, clientIp }) => {
  const { seed, workspaceId } = await listBoard(page, context, clientIp)
  await seed.board(workspaceId, "Launch")
  await seed.archiveBoard(await seed.board(workspaceId, "Old launch"))
  await page.reload()
  await expect(page.getByRole("link", { name: "Launch" })).toBeVisible()

  const dialog = await openListCopy(page, "To do")
  await dialog.getByRole("combobox", { name: "Board" }).click()
  await expect(page.getByRole("option", { name: "Launch", exact: true })).toBeVisible()
  await expect(page.getByRole("option", { name: "Old launch" })).toHaveCount(0)
})

test("a job a poll sees fail toasts its error", async ({ page, context, clientIp }) => {
  let status = "Running"
  const message = "The board has reached its limit of 5000 open cards."
  await page.route("**/api/v1/copy-jobs", async route => route.fulfill({
    json: {
      success: true,
      message: "",
      data: [
        status === "Failed"
          ? copyJob("Failed", [
              { field: null, code: "limitReached", message },
            ])
          : copyJob("Running"),
      ],
      errors: null,
    },
  }))
  await listBoard(page, context, clientIp)
  await page.waitForResponse("**/api/v1/copy-jobs")
  await expect(toast(page, message)).toHaveCount(0)

  status = "Failed"
  await expect(toast(page, message)).toBeVisible()
})

test("a job still running across a reload toasts once it lands", async ({ page, context, clientIp }) => {
  let holding = true
  await page.route("**/api/v1/copy-jobs", async (route) => {
    const response = await route.fetch()
    const json = await response.json() as { data: { status: string }[] }
    if (holding) {
      for (const job of json.data)
        job.status = "Running"
    }
    await route.fulfill({ response, json })
  })
  await listBoard(page, context, clientIp)

  const dialog = await openListCopy(page, "To do")
  await dialog.getByRole("button", { name: "Copy" }).click()
  await expect(toast(page, "Copying To do copy…")).toBeVisible()
  const polled = page.waitForResponse("**/api/v1/copy-jobs")
  await page.reload()
  await polled
  await expect(toast(page, "List copied")).toHaveCount(0)

  holding = false
  await expect(toast(page, "List copied")).toBeVisible({ timeout: JOB_FINISH_MS })
  await expect(cards(page, "To do copy")).toHaveCount(3)
})

function boardMenuButton(page: Page) {
  return page.getByRole("button", { name: /^Board menu/ })
}

function boardMenu(page: Page) {
  return page.getByRole("dialog", { name: "Board menu" })
}

function jobRow(page: Page, title: string) {
  return boardMenu(page).getByRole("listitem").filter({
    has: page.getByText(title, { exact: true }),
  })
}

async function copiedBoardRead(page: Page, sourceId: string) {
  return page.waitForResponse((response) => {
    const match = /\/api\/v1\/boards\/([^/?]+)$/.exec(response.url())
    return response.request().method() === "GET" && match !== null && match[1] !== sourceId
  })
}

async function startBoardCopy(page: Page) {
  await boardMenuButton(page).click()
  await boardMenu(page).getByRole("button", { name: "Copy board" }).click()
  const view = page.getByRole("dialog", { name: "Copy board" })
  await expect(view.getByText("The copy is private, and you're its only member. Comments, activity, and archived items stay behind.")).toBeVisible()
  await expect(view.getByRole("textbox", { name: "Name" })).toHaveValue("Roadmap copy")
  return view
}

async function submitBoardCopy(page: Page) {
  const reply = page.waitForResponse(response => response.request().method() === "POST" && /\/boards\/[^/]+\/copies$/.test(response.url()))
  await page.getByRole("dialog", { name: "Copy board" }).getByRole("button", { name: "Copy" }).click()
  const response = await reply
  expect(response.status()).toBe(202)
  return response.request().postDataJSON() as unknown
}

test("a board copy shows as a row until it's done, then opens as a private board", async ({ page, context, clientIp }) => {
  test.slow()
  const { workspaceId, boardId } = await listBoard(page, context, clientIp)

  const view = await startBoardCopy(page)
  await expect(view.getByRole("combobox", { name: "Workspace" })).toHaveText("Product")
  for (const part of [
    "Cards",
    "Labels",
    "Checklists",
    "Attachments",
  ])
    await expect(view.getByRole("checkbox", { name: part })).toBeChecked()
  expect(await submitBoardCopy(page)).toEqual({
    workspaceId,
    name: "Roadmap copy",
    keep: [
      "cards",
      "labels",
      "checklists",
      "attachments",
    ],
  })

  await expect(toast(page, "Copying Roadmap copy…")).toBeVisible()
  const row = jobRow(page, "Board: Roadmap")
  await expect(row.getByText(/^(Waiting|Copying)$/)).toBeVisible()
  await expect(row.getByText("Into Product. Nothing shows up until the whole copy lands. You can leave this page.")).toBeVisible()
  await expect(row.getByText("Done")).toBeVisible({ timeout: JOB_FINISH_MS })
  await expect(row.getByText("In Product.")).toBeVisible()

  const opened = copiedBoardRead(page, boardId)
  await row.getByRole("link", { name: "Open board" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Roadmap copy" })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/w/${workspaceId}/b/`))
  const { data } = await (await opened).json() as { data: { visibility: string } }
  expect(data.visibility).toBe("Private")
  await expect(listNames(page)).toHaveText([/^To do,/, /^Doing,/])
  await page.getByRole("button", { name: /^Board members/ }).click()
  await expect(page.getByRole("dialog", { name: "People" }).getByRole("listitem")).toHaveCount(1)
})

async function finishedBoardCopy(page: Page) {
  await startBoardCopy(page)
  await submitBoardCopy(page)
  const row = jobRow(page, "Board: Roadmap")
  await expect(row.getByText("Done")).toBeVisible({ timeout: JOB_FINISH_MS })
  return row
}

test("the dot turns green when a copy finishes and clears once the menu opens", async ({ page, context, clientIp }) => {
  test.slow()
  let holding = true
  await page.route("**/api/v1/copy-jobs", async (route) => {
    const response = await route.fetch()
    const json = await response.json() as { data: { status: string }[] }
    if (holding) {
      for (const job of json.data)
        job.status = "Running"
    }
    await route.fulfill({ response, json })
  })
  await listBoard(page, context, clientIp)

  await startBoardCopy(page)
  await submitBoardCopy(page)
  await boardMenu(page).getByRole("button", { name: "Close" }).click()
  await expect(boardMenu(page)).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Board menu, a copy is running" })).toBeVisible()

  holding = false
  await expect(page.getByRole("button", { name: "Board menu, a copy finished" })).toBeVisible({ timeout: JOB_FINISH_MS })

  await boardMenuButton(page).click()
  await expect(jobRow(page, "Board: Roadmap").getByText("Done")).toBeVisible()
  await expect(page.getByRole("button", { name: "Board menu", exact: true })).toBeVisible()

  await page.reload()
  await expect(jobRow(page, "Board: Roadmap").getByText("Done")).toBeVisible()
  await boardMenu(page).getByRole("button", { name: "Close" }).click()
  await expect(page.getByRole("button", { name: "Board menu", exact: true })).toBeVisible()
})

test("a dismissed row puts itself back when the API fails, and stays gone once it's dismissed", async ({ page, context, clientIp }) => {
  test.slow()
  await listBoard(page, context, clientIp)
  const row = await finishedBoardCopy(page)

  let fail = () => {}
  const failed = new Promise<void>((resolve) => {
    fail = resolve
  })
  await page.route("**/api/v1/copy-jobs/*", async (route) => {
    if (route.request().method() !== "DELETE")
      return route.fallback()
    await failed
    return route.fulfill(apiFailure(500, "Boom", "unexpected"))
  })
  await row.getByRole("button", { name: "Dismiss" }).click()
  await expect(row).toHaveCount(0)
  fail()
  await expect(toast(page, "Couldn't dismiss the copy.")).toBeVisible()
  await expect(row.getByText("Done")).toBeVisible()

  await page.unroute("**/api/v1/copy-jobs/*")
  const dismissed = page.waitForResponse(response => response.request().method() === "DELETE" && response.url().includes("/copy-jobs/"))
  await row.getByRole("button", { name: "Dismiss" }).click()
  await expect(row).toHaveCount(0)
  expect((await dismissed).ok()).toBe(true)

  await page.reload()
  await expect(boardMenu(page).getByRole("button", { name: "Copy board" })).toBeVisible()
  await expect(boardMenu(page).getByRole("list", { name: "Copies" })).toHaveCount(0)
})

test("an observer copies the board into their own workspace and lands on it as its admin", async ({ page, context, clientIp }) => {
  test.slow()
  const user = await signedInUser(page)
  const mine = await seedAs(context, clientIp)
  await mine.workspace("Mine")
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Roadmap", "Private")
  await owner.list(boardId, "To do")
  await owner.boardMember(boardId, user.username, "Observer")
  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await expect(listNames(page)).toHaveText([/^To do,/])

  const view = await startBoardCopy(page)
  await expect(view.getByRole("combobox", { name: "Workspace" })).toHaveText("Mine")
  await expect(view.getByRole("button", { name: "Copy" })).toBeEnabled()
  await submitBoardCopy(page)
  const row = jobRow(page, "Board: Roadmap")
  await expect(row.getByText("Done")).toBeVisible({ timeout: JOB_FINISH_MS })

  await row.getByRole("link", { name: "Open board" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Roadmap copy" })).toBeVisible()
  await page.getByRole("button", { name: /^Board members/ }).click()
  await expect(page.getByRole("dialog", { name: "People" }).getByRole("region", { name: /^Admins/ }).getByText(`@${user.username}`)).toBeVisible()
})
