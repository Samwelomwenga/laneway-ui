import type { BrowserContext, Page, Route } from "@playwright/test"
import { Buffer } from "node:buffer"
import { readFileSync } from "node:fs"
import path from "node:path"
import { apiFailure, seedAs, seedAsNewUser } from "./api"
import { newUser, signedInUser } from "./auth"
import { expect, test } from "./fixtures"

const PNG = readFileSync(path.join(__dirname, "fixtures", "cover.png"))

const IMAGE_ID = "00000000-0000-4000-8000-0000000000a1"

const FILE_ID = "00000000-0000-4000-8000-0000000000f1"

function stamps(cardId: string) {
  return {
    cardId,
    createdAt: "2026-12-01T09:00:00Z",
    updatedAt: null,
    createdBy: "00000000-0000-4000-8000-000000000001",
    updatedBy: null,
  }
}

function fileAttachment(cardId: string, id: string, fileName: string, mimeType: string) {
  return {
    id,
    kind: "File",
    name: fileName,
    url: null,
    fileName,
    mimeType,
    bytes: 2_516_582,
    ...stamps(cardId),
  }
}

function envelope(data: unknown) {
  return {
    success: true,
    message: "OK",
    data,
    statusCode: 200,
    errors: null,
    traceId: null,
  }
}

async function cardOnBoard(page: Page, context: BrowserContext, clientIp: string) {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  const listId = await seed.list(boardId, "To do")
  const cardId = await seed.card(listId, { title: "Launch post" })
  const boardUrl = `/w/${workspaceId}/b/${boardId}`
  return {
    seed,
    boardId,
    cardId,
    boardUrl,
    cardUrl: `${boardUrl}/c/${cardId}`,
  }
}

type Json = { data: Record<string, unknown> & { lists?: { cards: Record<string, unknown>[] }[] } }

async function patchReply(route: Route, patch: (data: Json["data"]) => void) {
  if (route.request().method() !== "GET")
    return route.fallback()
  const response = await route.fetch()
  const json = await response.json() as Json
  patch(json.data)
  return route.fulfill({ response, json })
}

async function stubCardReplies(page: Page, { boardId, cardId }: { boardId: string, cardId: string }, { attachments, coverId }: { attachments: unknown[], coverId?: string }) {
  const cover = coverId === undefined
    ? null
    : { attachmentId: coverId, color: null, url: "http://127.0.0.1:54321/signed" }
  await page.route(url => url.pathname === `/api/v1/boards/${boardId}`, async route => patchReply(route, (data) => {
    for (const card of data.lists?.flatMap(list => list.cards) ?? []) {
      if (card.id === cardId)
        card.cover = cover
    }
  }))
  await page.route(url => url.pathname === `/api/v1/cards/${cardId}`, async route => patchReply(route, (data) => {
    data.cover = cover
    data.attachments = attachments
  }))
}

async function serveContent(page: Page, attachmentId: string, reply: (route: Route) => Promise<void>) {
  const requests: string[] = []
  await page.route(url => url.pathname === `/api/v1/attachments/${attachmentId}/content`, async (route) => {
    requests.push(route.request().url())
    await reply(route)
  })
  return requests
}

function contentImage(scope: ReturnType<Page["getByRole"]>, attachmentId: string) {
  return scope.locator(`img[src*="/api/v1/attachments/${attachmentId}/content"]`)
}

async function loadedWidth(image: ReturnType<Page["locator"]>) {
  return image.evaluate(element => (element as HTMLImageElement).naturalWidth)
}

test("an image cover shows on the board card and in the card dialog", async ({ page, context, clientIp }) => {
  const card = await cardOnBoard(page, context, clientIp)
  await stubCardReplies(page, card, {
    attachments: [
      fileAttachment(card.cardId, IMAGE_ID, "cover.png", "image/png"),
    ],
    coverId: IMAGE_ID,
  })
  await serveContent(page, IMAGE_ID, async route => route.fulfill({ contentType: "image/png", body: PNG }))
  await page.goto(card.boardUrl)

  const onBoard = contentImage(page.getByRole("main"), IMAGE_ID)
  await expect(onBoard).toBeVisible()
  await expect.poll(async () => loadedWidth(onBoard)).toBe(16)

  await page.getByRole("main").getByRole("button", { name: "Launch post", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Launch post" })
  await expect(contentImage(dialog, IMAGE_ID)).toHaveCount(2)
  await expect.poll(async () => loadedWidth(contentImage(dialog, IMAGE_ID).first())).toBe(16)
})

test("a seeded link shows as a Link tile and opens its URL in a new tab", async ({ page, context, clientIp }) => {
  const { seed, cardId, cardUrl } = await cardOnBoard(page, context, clientIp)
  await seed.link(cardId, "https://docs.example.test/brief", "Launch brief")
  await context.route("https://docs.example.test/**", async route => route.fulfill({ contentType: "text/html", body: "<title>Brief</title>" }))
  await page.goto(cardUrl)

  const tiles = page.getByRole("dialog", { name: "Launch post" }).getByRole("region", { name: "Attachments" })
  await expect(tiles.locator("[data-attachment]")).toHaveText([/^Launch briefLink/])
  const link = tiles.getByRole("link", { name: "Launch brief" })
  await expect(link).toHaveAttribute("rel", "noopener noreferrer")

  const opened = context.waitForEvent("page")
  await link.click()
  const tab = await opened
  await tab.waitForURL("https://docs.example.test/brief")
})

test("a file tile checks the attachment, then sends the browser to its content", async ({ page, context, clientIp }) => {
  const card = await cardOnBoard(page, context, clientIp)
  const attachment = fileAttachment(card.cardId, FILE_ID, "report.pdf", "application/pdf")
  await stubCardReplies(page, card, {
    attachments: [attachment],
  })
  const order: string[] = []
  await page.route(url => url.pathname === `/api/v1/attachments/${FILE_ID}`, async (route) => {
    order.push("attachment")
    await route.fulfill({
      json: envelope(attachment),
    })
  })
  await serveContent(page, FILE_ID, async (route) => {
    order.push("content")
    await route.fulfill({
      contentType: "application/pdf",
      headers: { "content-disposition": "attachment; filename=report.pdf" },
      body: "%PDF-1.4",
    })
  })
  await page.goto(card.cardUrl)

  const tile = page.getByRole("dialog", { name: "Launch post" }).locator("[data-attachment]")
  await expect(tile).toHaveText(/^report\.pdf2\.4 MB/)
  const download = page.waitForEvent("download")
  await tile.getByRole("link", { name: "report.pdf" }).click()

  expect((await download).suggestedFilename()).toBe("report.pdf")
  expect(order).toEqual(["attachment", "content"])
})

test("an image that fails twice shows the tile's file icon and no broken image", async ({ page, context, clientIp }) => {
  const card = await cardOnBoard(page, context, clientIp)
  const attachment = fileAttachment(card.cardId, IMAGE_ID, "photo.png", "image/png")
  await stubCardReplies(page, card, {
    attachments: [attachment],
  })
  const checks: string[] = []
  await page.route(url => url.pathname === `/api/v1/attachments/${IMAGE_ID}`, async (route) => {
    checks.push(route.request().url())
    await route.fulfill({
      json: envelope(attachment),
    })
  })
  const requests = await serveContent(page, IMAGE_ID, async route => route.fulfill({ status: 500 }))
  await page.goto(card.cardUrl)

  const tile = page.getByRole("dialog", { name: "Launch post" }).locator("[data-attachment]")
  await expect(tile).toHaveText(/^photo\.png2\.4 MB/)
  await expect.poll(() => requests.map(url => new URL(url).search)).toEqual(["", "?r=1"])
  await expect(tile.locator("img")).toHaveCount(0)
  await expect(tile.locator("svg").first()).toBeVisible()
  expect(checks).toHaveLength(1)
})

const NOTES_ID = "00000000-0000-4000-8000-0000000000f2"

function attachmentsRegion(page: Page) {
  return page.getByRole("dialog", { name: "Launch post" }).getByRole("region", { name: "Attachments" })
}

/** The open dialog hides `main` from role queries, so this finds it by tag. */
function boardCount(page: Page, count: string) {
  return page.locator("main").getByText(count, { exact: true })
}

function notes(bytes = 12) {
  return {
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.alloc(bytes, "a"),
  }
}

type UploadReply = Parameters<Route["fulfill"]>[0]

async function stubUploads(page: Page, cardId: string, ...queue: UploadReply[]) {
  const posts: string[] = []
  await page.route(url => url.pathname === `/api/v1/cards/${cardId}/attachments`, async (route) => {
    if (route.request().method() !== "POST")
      return route.fallback()
    posts.push(route.request().headers()["content-type"] ?? "")
    const reply = queue.shift() ?? { status: 500 }
    return route.fulfill(reply)
  })
  return posts
}

function created(cardId: string) {
  return {
    status: 201,
    json: {
      ...envelope(fileAttachment(cardId, NOTES_ID, "notes.txt", "text/plain")),
      statusCode: 201,
    },
  }
}

async function pickFiles(page: Page, files: Parameters<Page["setInputFiles"]>[1]) {
  const chooser = page.waitForEvent("filechooser")
  await attachmentsRegion(page).getByRole("button", { name: "Upload", exact: true }).click()
  await (await chooser).setFiles(files)
}

test("an upload by the picker shows a pending tile, then the attachment and the board card's count", async ({ page, context, clientIp }) => {
  const { cardId, cardUrl } = await cardOnBoard(page, context, clientIp)
  let release = () => {}
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  const posts: string[] = []
  await page.route(url => url.pathname === `/api/v1/cards/${cardId}/attachments`, async (route) => {
    if (route.request().method() !== "POST")
      return route.fallback()
    posts.push(route.request().headers()["content-type"] ?? "")
    await held
    return route.fulfill(created(cardId))
  })
  await page.goto(cardUrl)

  await pickFiles(page, notes())

  const region = attachmentsRegion(page)
  await expect(region.getByRole("progressbar", { name: "Uploading notes.txt" })).toBeVisible()
  release()
  await expect(region.getByRole("link", { name: "notes.txt" })).toBeVisible()
  await expect(region.getByRole("progressbar")).toHaveCount(0)
  await expect(boardCount(page, "1 attachment")).toBeAttached()
  expect(posts).toHaveLength(1)
  expect(posts[0]).toMatch(/^multipart\/form-data; boundary=/)
})

test("an upload by drop adds the attachment", async ({ page, context, clientIp }) => {
  const { cardId, cardUrl } = await cardOnBoard(page, context, clientIp)
  await stubUploads(page, cardId, created(cardId))
  await page.goto(cardUrl)

  const region = attachmentsRegion(page)
  const dataTransfer = await page.evaluateHandle(() => {
    const transfer = new DataTransfer()
    transfer.items.add(new File(["notes"], "notes.txt", { type: "text/plain" }))
    return transfer
  })
  await region.dispatchEvent("dragover", { dataTransfer })
  await region.dispatchEvent("drop", { dataTransfer })

  await expect(region.getByRole("link", { name: "notes.txt" })).toBeVisible()
  await expect(boardCount(page, "1 attachment")).toBeAttached()
})

test("a refused type or a file over 10 MB toasts by name and sends nothing", async ({ page, context, clientIp }) => {
  const { cardId, cardUrl } = await cardOnBoard(page, context, clientIp)
  const posts = await stubUploads(page, cardId)
  await page.goto(cardUrl)

  await pickFiles(page, [
    {
      name: "photo.heic",
      mimeType: "image/heic",
      buffer: Buffer.from("heic"),
    },
    {
      name: "big.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.alloc(11 * 1024 * 1024),
    },
  ])

  await expect(page.getByText("photo.heic isn't a type Laneway can attach.")).toBeVisible()
  await expect(page.getByText("big.pdf is over 10 MB.")).toBeVisible()
  await expect(attachmentsRegion(page).getByRole("listitem")).toHaveCount(1)
  expect(posts).toEqual([])
})

test("refused uploads stay as failed tiles with the reason and no Retry", async ({ page, context, clientIp }) => {
  const { cardId, cardUrl } = await cardOnBoard(page, context, clientIp)
  await stubUploads(
    page,
    cardId,
    { status: 413 },
    apiFailure(400, "This file's bytes don't match its type.", "typeNotAllowed"),
    apiFailure(409, "The card is full", "limitReached"),
  )
  await page.goto(cardUrl)

  const region = attachmentsRegion(page)
  for (const name of ["a.png", "b.png", "c.png"]) {
    await pickFiles(page, { name, mimeType: "image/png", buffer: PNG })
    await expect(region.locator("[data-upload=failed]").filter({ hasText: name })).toBeVisible()
  }

  await expect(region.locator("[data-upload=failed]")).toHaveText([
    /c\.png.*This card already has 100 attachments\./,
    /b\.png.*This file's bytes don't match its type\./,
    /a\.png.*This file is over 10 MB\./,
  ])
  await expect(region.getByRole("button", { name: /^Retry/ })).toHaveCount(0)
  await expect(boardCount(page, "1 attachment")).toHaveCount(0)
})

test("a failed upload offers Retry, survives closing the dialog, and Dismiss removes it", async ({ page, context, clientIp }) => {
  const { cardId, cardUrl } = await cardOnBoard(page, context, clientIp)
  await stubUploads(page, cardId, { status: 500 }, { status: 500 }, created(cardId))
  await page.goto(cardUrl)

  const region = attachmentsRegion(page)
  await pickFiles(page, notes())
  const failed = region.locator("[data-upload=failed]")
  await expect(failed).toContainText("Couldn't upload this file.")

  await page.getByRole("dialog", { name: "Launch post" }).getByRole("button", { name: "Close" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await page.getByRole("main").getByRole("button", { name: "Launch post", exact: true }).click()
  await expect(failed).toContainText("Couldn't upload this file.")

  await failed.getByRole("button", { name: "Retry notes.txt" }).click()
  await expect(failed).toContainText("Couldn't upload this file.")
  await failed.getByRole("button", { name: "Retry notes.txt" }).click()
  await expect(region.getByRole("link", { name: "notes.txt" })).toBeVisible()
  await expect(failed).toHaveCount(0)
  await expect(boardCount(page, "1 attachment")).toBeAttached()

  await pickFiles(page, notes())
  await expect(failed).toContainText("Couldn't upload this file.")
  await failed.getByRole("button", { name: "Dismiss notes.txt" }).click()
  await expect(failed).toHaveCount(0)
})

test("a link adds, renames, and deletes after an inline confirmation, and the board card's count follows", async ({ page, context, clientIp }) => {
  const { cardUrl } = await cardOnBoard(page, context, clientIp)
  await page.goto(cardUrl)

  const region = attachmentsRegion(page)
  await region.getByRole("button", { name: "Link", exact: true }).click()
  await region.getByRole("textbox", { name: "Link" }).fill("ftp://files.example.test")
  await region.getByRole("button", { name: "Attach link" }).click()
  await expect(region.getByText("Enter a link that starts with http:// or https://.")).toBeVisible()
  await region.getByRole("textbox", { name: "Link" }).fill("https://docs.example.test/brief")
  await region.getByRole("textbox", { name: "Name (optional)" }).fill("Launch brief")
  await region.getByRole("button", { name: "Attach link" }).click()

  await expect(region.getByRole("link", { name: "Launch brief" })).toHaveAttribute("href", "https://docs.example.test/brief")
  await expect(region.getByRole("form", { name: "Add a link" })).toHaveCount(0)
  await expect(boardCount(page, "1 attachment")).toBeAttached()

  await region.getByRole("button", { name: "Actions for Launch brief" }).click()
  await page.getByRole("menuitem", { name: "Rename" }).click()
  const rename = region.getByRole("textbox", { name: "Rename Launch brief" })
  await expect(rename).toBeFocused()
  await rename.fill("Brief v2")
  const renamed = page.waitForResponse(response => response.request().method() === "PUT" && response.url().includes("/api/v1/attachments/"))
  await rename.press("Enter")
  await expect(region.getByRole("link", { name: "Brief v2" })).toBeVisible()
  expect((await renamed).ok()).toBe(true)

  await page.reload()
  await expect(region.getByRole("link", { name: "Brief v2" })).toBeVisible()

  await region.getByRole("button", { name: "Actions for Brief v2" }).click()
  await page.getByRole("menuitem", { name: "Delete" }).click()
  const confirm = region.getByRole("group", { name: "Delete Brief v2" })
  await expect(confirm).toContainText("Delete Brief v2? This can't be undone.")
  await confirm.getByRole("button", { name: "Cancel" }).click()
  await expect(region.getByRole("link", { name: "Brief v2" })).toBeVisible()

  await region.getByRole("button", { name: "Actions for Brief v2" }).click()
  await page.getByRole("menuitem", { name: "Delete" }).click()
  const deleted = page.waitForResponse(response => response.request().method() === "DELETE")
  await confirm.getByRole("button", { name: "Delete" }).click()
  await expect(region.getByRole("link", { name: "Brief v2" })).toHaveCount(0)
  expect((await deleted).status()).toBe(204)
  await expect(boardCount(page, "1 attachment")).toHaveCount(0)

  await page.reload()
  await expect(region.getByRole("listitem")).toHaveCount(1)
})

test("an observer sees tiles but no Upload, Link, Rename, or Delete", async ({ page, clientIp }) => {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Shared board", "Private")
  const listId = await owner.list(boardId, "To do")
  const cardId = await owner.card(listId, { title: "Launch post" })
  await owner.link(cardId, "https://docs.example.test/brief", "Launch brief")
  await owner.boardMember(boardId, user.username, "Observer")

  await page.goto(`/w/${workspaceId}/b/${boardId}/c/${cardId}`)

  const region = attachmentsRegion(page)
  await expect(region.getByRole("link", { name: "Launch brief" })).toBeVisible()
  await expect(region.getByRole("button", { name: "Upload", exact: true })).toHaveCount(0)
  await expect(region.getByRole("button", { name: "Link", exact: true })).toHaveCount(0)
  await expect(region.getByRole("button", { name: "Actions for Launch brief" })).toHaveCount(0)
  await expect(region.getByText("Drop files here")).toHaveCount(0)
})
