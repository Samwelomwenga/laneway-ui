import type { BrowserContext, Page, Route } from "@playwright/test"
import { readFileSync } from "node:fs"
import path from "node:path"
import { seedAs } from "./api"
import { signedInUser } from "./auth"

export const PNG = readFileSync(path.join(__dirname, "fixtures", "cover.png"))

export const IMAGE_ID = "00000000-0000-4000-8000-0000000000a1"

export const FILE_ID = "00000000-0000-4000-8000-0000000000f1"

function stamps(cardId: string) {
  return {
    cardId,
    createdAt: "2026-12-01T09:00:00Z",
    updatedAt: null,
    createdBy: "00000000-0000-4000-8000-000000000001",
    updatedBy: null,
  }
}

export function fileAttachment(cardId: string, id: string, fileName: string, mimeType: string) {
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

export function envelope(data: unknown) {
  return {
    success: true,
    message: "OK",
    data,
    statusCode: 200,
    errors: null,
    traceId: null,
  }
}

export async function cardOnBoard(page: Page, context: BrowserContext, clientIp: string) {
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

export async function patchReply(route: Route, patch: (data: Json["data"]) => void) {
  if (route.request().method() !== "GET")
    return route.fallback()
  const response = await route.fetch()
  const json = await response.json() as Json
  patch(json.data)
  return route.fulfill({ response, json })
}

export async function serveContent(page: Page, attachmentId: string, reply: (route: Route) => Promise<void>) {
  const requests: string[] = []
  await page.route(url => url.pathname === `/api/v1/attachments/${attachmentId}/content`, async (route) => {
    requests.push(route.request().url())
    await reply(route)
  })
  return requests
}

export function contentImage(scope: ReturnType<Page["getByRole"]>, attachmentId: string) {
  return scope.locator(`img[src*="/api/v1/attachments/${attachmentId}/content"]`)
}

export function attachmentsRegion(page: Page) {
  return page.getByRole("dialog", { name: "Launch post" }).getByRole("region", { name: "Attachments" })
}
