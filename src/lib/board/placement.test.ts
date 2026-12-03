import { describe, expect, it } from "vitest"
import { anchorFor, estimatePosition, wasRenumbered } from "@/lib/board/placement"

const at = (...positions: number[]) => positions.map((position, index) => ({ id: `item-${index}`, position }))

describe("estimatePosition", () => {
  it("takes the midpoint between the two neighbours", () => {
    expect(estimatePosition(at(65536, 131072), 1)).toBe(98304)
  })

  it("halves the first position at the top, as the server does", () => {
    expect(estimatePosition(at(65536, 131072), 0)).toBe(32768)
  })

  it("adds 65536 past the last item at the bottom", () => {
    expect(estimatePosition(at(65536, 131072), 2)).toBe(196608)
  })

  it("starts an empty list at 65536", () => {
    expect(estimatePosition([], 0)).toBe(65536)
  })
})

describe("anchorFor", () => {
  const siblings = at(65536, 131072)

  it("sends top for the first slot", () => {
    expect(anchorFor(siblings, 0)).toEqual({ position: "top" })
  })

  it("sends the item above for a middle slot", () => {
    expect(anchorFor(siblings, 1)).toEqual({ after: "item-0" })
  })

  it("sends the last item for the bottom slot", () => {
    expect(anchorFor(siblings, 2)).toEqual({ after: "item-1" })
  })

  it("sends no anchor into an empty list", () => {
    expect(anchorFor([], 0)).toEqual({})
  })

  it("skips pending items, which the server doesn't know yet", () => {
    const withPending = [
      { id: "item-0", position: 65536 },
      { id: "pending-1", position: 131072, pending: true as const },
    ]
    expect(anchorFor(withPending, 2)).toEqual({ after: "item-0" })
    expect(anchorFor([
      { id: "pending-1", pending: true as const },
    ], 1)).toEqual({})
  })
})

describe("wasRenumbered", () => {
  const siblings = at(65536, 131072)

  it("trusts a reply between the neighbours", () => {
    expect(wasRenumbered(siblings, 1, 98304)).toBe(false)
  })

  it("trusts a reply at either end", () => {
    expect(wasRenumbered(siblings, 0, 32768)).toBe(false)
    expect(wasRenumbered(siblings, 2, 196608)).toBe(false)
    expect(wasRenumbered([], 0, 65536)).toBe(false)
  })

  it("spots a reply outside the neighbours", () => {
    expect(wasRenumbered(siblings, 1, 131072)).toBe(true)
    expect(wasRenumbered(siblings, 0, 65536)).toBe(true)
    expect(wasRenumbered(siblings, 2, 131072)).toBe(true)
  })

  it("ignores pending items, whose positions are only guesses", () => {
    const withPending = [
      { id: "item-0", position: 65536 },
      { id: "pending-1", position: 131072, pending: true as const },
    ]
    expect(wasRenumbered(withPending, 2, 131072)).toBe(false)
  })
})
