import type { BrowserContext, Page, Route } from "@playwright/test"
import { readFileSync } from "node:fs"
import path from "node:path"
import { seedAs } from "./api"
import { signedInUser } from "./auth"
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
  await expect(tiles.getByRole("listitem")).toHaveText(["Launch briefLink"])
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

  const tile = page.getByRole("dialog", { name: "Launch post" }).getByRole("listitem")
  await expect(tile).toHaveText("report.pdf2.4 MB")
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

  const tile = page.getByRole("dialog", { name: "Launch post" }).getByRole("listitem")
  await expect(tile).toHaveText("photo.png2.4 MB")
  await expect.poll(() => requests.map(url => new URL(url).search)).toEqual(["", "?r=1"])
  await expect(tile.locator("img")).toHaveCount(0)
  await expect(tile.locator("svg")).toBeVisible()
  expect(checks).toHaveLength(1)
})
