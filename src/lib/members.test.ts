import { describe, expect, it } from "vitest"
import { isLastAdmin } from "@/lib/members"

const ada = { id: "ada", role: "Admin" } as const
const ben = { id: "ben", role: "Admin" } as const
const cleo = { id: "cleo", role: "Normal" } as const

describe("isLastAdmin", () => {
  it("is true for the only admin and false for a member who isn't one", () => {
    expect(isLastAdmin([ada, cleo], ada)).toBe(true)
    expect(isLastAdmin([ada, cleo], cleo)).toBe(false)
  })

  it("is false while another admin stays", () => {
    expect(isLastAdmin([ada, ben], ada)).toBe(false)
  })

  it("doesn't count another admin who is pending deletion", () => {
    const leaving = { ...ben, pendingDeletion: true }

    expect(isLastAdmin([ada, leaving], ada)).toBe(true)
    expect(isLastAdmin([ada, leaving], leaving)).toBe(false)
  })

  it("reads the board's lowercase roles the same way", () => {
    expect(isLastAdmin([
      { id: "ada", role: "admin" },
      { id: "ben", role: "admin", pendingDeletion: true },
    ], { id: "ada", role: "admin" })).toBe(true)
  })
})
