import { seedAs } from "./api"
import { signedInUser } from "./auth"
import { expect, test } from "./fixtures"

test("All mixes a card's changes in as sentences, oldest first, and Comments hides them", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  const listId = await seed.list(boardId, "To do")
  await seed.list(boardId, "Doing")
  const cardId = await seed.card(listId, { title: "Fix login" })
  await seed.label(boardId, { name: "Bug", color: "Red" })
  await page.goto(`/w/${workspaceId}/b/${boardId}/c/${cardId}`)

  const before = page.getByRole("dialog", { name: "Fix login" })
  await before.getByRole("button", { name: "Move…" }).click()
  const panel = page.getByRole("dialog", { name: "Move Fix login" })
  await panel.getByRole("combobox", { name: "List" }).click()
  await page.getByRole("option", { name: "Doing", exact: true }).click()
  await panel.getByRole("button", { name: "Move" }).click()
  await expect(panel).toBeHidden()

  const title = before.getByRole("textbox", { name: "Card title" })
  await title.fill("Fix sign-in")
  await title.press("Enter")
  const dialog = page.getByRole("dialog", { name: "Fix sign-in" })

  await dialog.getByRole("combobox", { name: "Labels" }).click()
  await page.getByRole("option", { name: /Bug/ }).click()
  await expect(dialog.getByRole("button", { name: "Remove Bug" })).toBeVisible()
  await page.keyboard.press("Escape")

  const conversation = dialog.getByRole("region", { name: "Conversation" })
  await conversation.getByRole("tab", { name: "All" }).click()

  const changes = conversation
    .getByRole("list", { name: "Comments and activity" })
    .getByRole("listitem")
    .filter({ hasText: /moved|renamed|label/ })
  await expect(changes).toHaveCount(3)
  await expect(changes.nth(0)).toContainText("moved this card from To do to Doing")
  await expect(changes.nth(1)).toContainText("renamed this card from \"Fix login\"")
  await expect(changes.nth(2)).toContainText("added the Bug label to this card")

  await conversation.getByRole("tab", { name: "Comments" }).click()
  await expect(conversation.getByText("No comments yet.")).toBeVisible()
  await expect(conversation.getByText(/moved this card/)).toHaveCount(0)
})
