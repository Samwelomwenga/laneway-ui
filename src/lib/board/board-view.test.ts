import type { BoardView } from "@/types/api/board"
import type { BoardCard } from "@/types/api/card"
import type { BoardList } from "@/types/api/list"
import { describe, expect, it } from "vitest"
import { toBoardData, toWireDueDate } from "@/lib/board/board-view"

const STAMPS = {
  createdAt: "2026-11-01T09:00:00Z",
  updatedAt: null,
  createdBy: "user-1",
  updatedBy: null,
}

function card(overrides: Partial<BoardCard> & Pick<BoardCard, "id">): BoardCard {
  return {
    title: overrides.id,
    hasDescription: false,
    dueDate: null,
    position: 65536,
    listId: "list-1",
    isDueComplete: false,
    startDate: null,
    dueReminderMinutes: null,
    isArchived: false,
    labelIds: [],
    checkItemCount: 0,
    checkedItemCount: 0,
    attachmentCount: 0,
    commentCount: 0,
    cover: null,
    ...STAMPS,
    ...overrides,
  }
}

function list(overrides: Partial<BoardList> & Pick<BoardList, "id">): BoardList {
  return {
    name: overrides.id,
    position: 65536,
    boardId: "board-1",
    color: null,
    isArchived: false,
    cards: [],
    ...STAMPS,
    ...overrides,
  }
}

function view(lists: BoardList[]): BoardView {
  return {
    id: "board-1",
    name: "Roadmap",
    description: "",
    workspaceId: "workspace-1",
    visibility: "Workspace",
    isArchived: false,
    ...STAMPS,
    labels: [],
    lists,
  }
}

function dueOf(dueDate: string, { timeZone, now }: { timeZone: string, now: string }) {
  const board = toBoardData(view([
    list({
      id: "list-1",
      cards: [
        card({ id: "card-1", dueDate }),
      ],
    }),
  ]), {
    timeZone,
    now: new Date(now),
  })
  return board.lists[0]?.cards[0]?.due
}

describe("toBoardData", () => {
  it("orders lists and cards by position, then createdAt, then id", () => {
    const board = toBoardData(view([
      list({ id: "list-b", position: 2 }),
      list({
        id: "list-a",
        position: 1,
        cards: [
          card({ id: "card-late", position: 1, createdAt: "2026-11-02T09:00:00Z" }),
          card({ id: "card-z", position: 1, createdAt: "2026-11-01T09:00:00Z" }),
          card({ id: "card-last", position: 3 }),
          card({ id: "card-y", position: 1, createdAt: "2026-11-01T09:00:00Z" }),
        ],
      }),
    ]), {
      timeZone: "UTC",
      now: new Date("2026-11-10T12:00:00Z"),
    })

    expect(board.lists.map(item => item.id)).toEqual(["list-a", "list-b"])
    expect(board.lists[0]?.cards.map(item => item.id)).toEqual([
      "card-y",
      "card-z",
      "card-late",
      "card-last",
    ])
  })

  it("reads a due date picked as end of day in Nairobi as that day", () => {
    expect(dueOf("2026-12-05T20:59:59Z", { timeZone: "Africa/Nairobi", now: "2026-12-01T12:00:00Z" }))
      .toEqual({ date: "2026-12-05", complete: false, overdue: false })
  })

  it("reads the same instant as the next day in Tokyo", () => {
    expect(dueOf("2026-12-05T20:59:59Z", { timeZone: "Asia/Tokyo", now: "2026-12-01T12:00:00Z" }))
      .toEqual({ date: "2026-12-06", complete: false, overdue: false })
  })

  it("turns a due date overdue at midnight in the profile's zone, not in UTC", () => {
    const due = "2026-12-05T20:59:59Z"
    const zone = "Africa/Nairobi"

    expect(dueOf(due, { timeZone: zone, now: "2026-12-05T20:59:59Z" })?.overdue).toBe(false)
    expect(dueOf(due, { timeZone: zone, now: "2026-12-05T21:00:00Z" })?.overdue).toBe(true)
  })

  it("keeps the board's description and visibility for About this board", () => {
    const board = toBoardData({
      ...view([]),
      description: "Plans for the next two quarters",
      visibility: "Private",
    }, {
      timeZone: "UTC",
      now: new Date("2026-11-01T09:00:00Z"),
    })
    expect(board).toMatchObject({
      description: "Plans for the next two quarters",
      visibility: "Private",
    })
  })

  it("says whether the board is archived, for the banner", () => {
    const board = toBoardData({
      ...view([]),
      isArchived: true,
    }, {
      timeZone: "UTC",
      now: new Date("2026-11-01T09:00:00Z"),
    })
    expect(board.isArchived).toBe(true)
  })

  it("never marks a complete due date overdue", () => {
    const board = toBoardData(view([
      list({
        id: "list-1",
        cards: [
          card({ id: "card-1", dueDate: "2026-11-01T20:59:59Z", isDueComplete: true }),
        ],
      }),
    ]), {
      timeZone: "Africa/Nairobi",
      now: new Date("2026-12-01T12:00:00Z"),
    })

    expect(board.lists[0]?.cards[0]?.due).toEqual({ date: "2026-11-01", complete: true, overdue: false })
  })

  it("draws an image cover from its attachment and a color cover from its color", () => {
    const board = toBoardData(view([
      list({
        id: "list-1",
        cards: [
          card({
            id: "card-image",
            position: 1,
            cover: { attachmentId: "attachment-1", color: null, url: "https://storage.test/signed" },
          }),
          card({
            id: "card-color",
            position: 2,
            cover: { attachmentId: null, color: "Sky", url: null },
          }),
          card({ id: "card-bare", position: 3 }),
        ],
      }),
    ]), {
      timeZone: "UTC",
      now: new Date("2026-11-10T12:00:00Z"),
    })

    expect(board.lists[0]?.cards.map(item => item.cover)).toEqual([
      { kind: "image", attachmentId: "attachment-1" },
      { kind: "color", color: "sky" },
      undefined,
    ])
  })
})

describe("toWireDueDate", () => {
  it("sends a picked day as the last millisecond of that day in Los Angeles", () => {
    expect(toWireDueDate("2026-12-10", "America/Los_Angeles")).toBe("2026-12-11T07:59:59.999Z")
  })

  it("sends a picked day as the last millisecond of that day in Kiritimati", () => {
    expect(toWireDueDate("2026-12-10", "Pacific/Kiritimati")).toBe("2026-12-10T09:59:59.999Z")
  })

  it("falls back to UTC for a zone it doesn't know", () => {
    expect(toWireDueDate("2026-12-10", "Not/AZone")).toBe("2026-12-10T23:59:59.999Z")
  })
})
