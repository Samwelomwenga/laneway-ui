import type { Page, Route } from "@playwright/test"
import { Buffer } from "node:buffer"
import { apiFailure, seedAsNewUser } from "./api"
import { attachmentsRegion, cardOnBoard, contentImage, envelope, fileAttachment, IMAGE_ID, patchReply, PNG, serveContent } from "./attachment-stubs"
import { newUser, signedInUser } from "./auth"
import { expect, test } from "./fixtures"

type WireCover = { attachmentId: string | null, color: string | null, url: string | null } | null

type Reply = NonNullable<Parameters<Route["fulfill"]>[0]>

type CoverStub = {
  cover: WireCover
  puts: unknown[]
  refuseNext?: Reply
}

const BLUE: WireCover = { attachmentId: null, color: "Blue", url: null }

function imageCover(attachmentId: string): WireCover {
  return { attachmentId, color: null, url: `/api/v1/attachments/${attachmentId}/content` }
}

function coverFrom({ attachmentId, color }: { attachmentId?: string, color?: string }): WireCover {
  if (attachmentId !== undefined)
    return imageCover(attachmentId)
  if (color !== undefined)
    return { attachmentId: null, color, url: null }
  return null
}

/** laneway-api's e2e stack has no storage, so these cards carry a stubbed image and a cover the stub keeps. */
async function stubImageCard(page: Page, { boardId, cardId }: { boardId: string, cardId: string }, cover: WireCover = null) {
  const stub: CoverStub = { cover, puts: [] }
  const attachments = [
    fileAttachment(cardId, IMAGE_ID, "cover.png", "image/png"),
  ]
  await page.route(url => url.pathname === `/api/v1/boards/${boardId}`, async route => patchReply(route, (data) => {
    for (const card of data.lists?.flatMap(list => list.cards) ?? []) {
      if (card.id === cardId) {
        card.cover = stub.cover
        card.attachmentCount = attachments.length
      }
    }
  }))
  await page.route(url => url.pathname === `/api/v1/cards/${cardId}`, async route => patchReply(route, (data) => {
    data.cover = stub.cover
    data.attachments = attachments
  }))
  await page.route(url => url.pathname === `/api/v1/cards/${cardId}/cover`, async (route) => {
    const body = route.request().postDataJSON() as { attachmentId?: string, color?: string }
    stub.puts.push(body)
    const refusal = stub.refuseNext
    stub.refuseNext = undefined
    if (refusal)
      return route.fulfill(refusal)
    stub.cover = coverFrom(body)
    return route.fulfill({ status: 204 })
  })
  await serveContent(page, IMAGE_ID, async route => route.fulfill({ contentType: "image/png", body: PNG }))
  return stub
}

function cardDialog(page: Page) {
  return page.getByRole("dialog", { name: "Launch post" })
}

/** The open dialog hides `main` from role queries, so this finds it by tag. */
function boardCard(page: Page) {
  return page.locator("main").locator("[data-slot=card]").filter({ hasText: "Launch post" })
}

async function openCoverPopover(page: Page, trigger: "Add a cover" | "Change cover") {
  await cardDialog(page).getByRole("button", { name: trigger }).click()
  return page.getByRole("dialog", { name: "Cover" })
}

async function tileMenu(page: Page) {
  await attachmentsRegion(page).getByRole("button", { name: "Actions for cover.png" }).click()
  return page.getByRole("menu")
}

test("a color cover shows on the board card and survives a reload", async ({ page, context, clientIp }) => {
  const { cardUrl } = await cardOnBoard(page, context, clientIp)
  await page.goto(cardUrl)

  const popover = await openCoverPopover(page, "Add a cover")
  await expect(popover.getByRole("button", { name: "Remove cover" })).toHaveCount(0)
  await popover.getByRole("button", { name: "Blue" }).click()

  await expect(cardDialog(page).getByRole("button", { name: "Change cover" })).toBeVisible()
  await expect(boardCard(page).locator("[data-color=blue]")).toBeAttached()

  await page.reload()
  await expect(boardCard(page).locator("[data-color=blue]")).toBeAttached()
  const reopened = await openCoverPopover(page, "Change cover")
  await expect(reopened.getByRole("button", { name: "Blue" })).toHaveAttribute("aria-pressed", "true")
})

test("a card switches from a color to an image cover, then loses its cover", async ({ page, context, clientIp }) => {
  const card = await cardOnBoard(page, context, clientIp)
  const stub = await stubImageCard(page, card, BLUE)
  await page.goto(card.cardUrl)

  const popover = await openCoverPopover(page, "Change cover")
  await expect(popover.getByRole("button", { name: "Blue" })).toHaveAttribute("aria-pressed", "true")
  await popover.getByRole("button", { name: "cover.png" }).click()

  await expect(contentImage(cardDialog(page), IMAGE_ID)).toHaveCount(2)
  await expect(boardCard(page).locator(`img[src*="${IMAGE_ID}"]`)).toBeAttached()
  await expect(boardCard(page).locator("[data-color]")).toHaveCount(0)

  const again = await openCoverPopover(page, "Change cover")
  await expect(again.getByRole("button", { name: "cover.png" })).toHaveAttribute("aria-pressed", "true")
  await again.getByRole("button", { name: "Remove cover" }).click()

  await expect(cardDialog(page).getByRole("button", { name: "Add a cover" })).toBeVisible()
  await expect(boardCard(page).locator("img")).toHaveCount(0)
  expect(stub.puts).toEqual([
    { attachmentId: IMAGE_ID },
    {},
  ])
})

test("an image tile's menu makes it the cover, then offers Remove cover", async ({ page, context, clientIp }) => {
  const card = await cardOnBoard(page, context, clientIp)
  const stub = await stubImageCard(page, card)
  await page.goto(card.cardUrl)

  await (await tileMenu(page)).getByRole("menuitem", { name: "Make cover" }).click()
  await expect(cardDialog(page).getByRole("button", { name: "Change cover" })).toBeVisible()
  await expect(boardCard(page).locator(`img[src*="${IMAGE_ID}"]`)).toBeAttached()

  const menu = await tileMenu(page)
  await expect(menu.getByRole("menuitem", { name: "Make cover" })).toHaveCount(0)
  await menu.getByRole("menuitem", { name: "Remove cover" }).click()
  await expect(cardDialog(page).getByRole("button", { name: "Add a cover" })).toBeVisible()
  expect(stub.puts).toEqual([
    { attachmentId: IMAGE_ID },
    {},
  ])
})

test("a refused image rolls the cover back and toasts the API's reason", async ({ page, context, clientIp }) => {
  const card = await cardOnBoard(page, context, clientIp)
  const stub = await stubImageCard(page, card)
  const reason = "The attachment isn't a PNG, JPEG, GIF, or WebP image."
  stub.refuseNext = apiFailure(400, reason, "notImage")
  await page.goto(card.cardUrl)

  await (await tileMenu(page)).getByRole("menuitem", { name: "Make cover" }).click()

  await expect(page.locator("[data-slot=toast]").filter({ hasText: reason })).toBeVisible()
  await expect(cardDialog(page).getByRole("button", { name: "Add a cover" })).toBeVisible()
  await expect(boardCard(page).locator("img")).toHaveCount(0)
})

test("an image uploaded through the popover becomes the cover", async ({ page, context, clientIp }) => {
  const card = await cardOnBoard(page, context, clientIp)
  const stub = await stubImageCard(page, card)
  const uploadedId = "00000000-0000-4000-8000-0000000000a2"
  await page.route(url => url.pathname === `/api/v1/cards/${card.cardId}/attachments`, async (route) => {
    if (route.request().method() !== "POST")
      return route.fallback()
    return route.fulfill({
      status: 201,
      json: {
        ...envelope(fileAttachment(card.cardId, uploadedId, "photo.webp", "image/webp")),
        statusCode: 201,
      },
    })
  })
  await serveContent(page, uploadedId, async route => route.fulfill({ contentType: "image/png", body: PNG }))
  await page.goto(card.cardUrl)

  const popover = await openCoverPopover(page, "Add a cover")
  const chooser = page.waitForEvent("filechooser")
  await popover.getByRole("button", { name: "Upload an image" }).click()
  await (await chooser).setFiles({ name: "photo.webp", mimeType: "image/webp", buffer: PNG })

  await expect(attachmentsRegion(page).getByRole("link", { name: "photo.webp" })).toBeVisible()
  await expect(cardDialog(page).getByRole("button", { name: "Change cover" })).toBeVisible()
  expect(stub.puts).toEqual([
    { attachmentId: uploadedId },
  ])
})

test("the popover's upload refuses a file that isn't an image and sends nothing", async ({ page, context, clientIp }) => {
  const { cardId, cardUrl } = await cardOnBoard(page, context, clientIp)
  const posts: string[] = []
  await page.route(url => url.pathname === `/api/v1/cards/${cardId}/attachments`, async (route) => {
    posts.push(route.request().method())
    return route.fallback()
  })
  await page.goto(cardUrl)

  const popover = await openCoverPopover(page, "Add a cover")
  const chooser = page.waitForEvent("filechooser")
  await popover.getByRole("button", { name: "Upload an image" }).click()
  await (await chooser).setFiles({
    name: "brief.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4"),
  })

  await expect(page.locator("[data-slot=toast]").filter({ hasText: "brief.pdf isn't a PNG, JPEG, GIF, or WebP." })).toBeVisible()
  expect(posts).toEqual([])
})

test("an observer sees no Change cover, Add a cover, or cover items on a tile", async ({ page, clientIp }) => {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Shared board", "Private")
  const listId = await owner.list(boardId, "To do")
  const cardId = await owner.card(listId, { title: "Launch post" })
  await owner.boardMember(boardId, user.username, "Observer")
  await stubImageCard(page, { boardId, cardId }, BLUE)

  await page.goto(`/w/${workspaceId}/b/${boardId}/c/${cardId}`)

  await expect(attachmentsRegion(page).getByRole("link", { name: "cover.png" })).toBeVisible()
  await expect(cardDialog(page).getByRole("button", { name: "Change cover" })).toHaveCount(0)
  await expect(cardDialog(page).getByRole("button", { name: "Add a cover" })).toHaveCount(0)
  await expect(attachmentsRegion(page).getByRole("button", { name: "Actions for cover.png" })).toHaveCount(0)
})
