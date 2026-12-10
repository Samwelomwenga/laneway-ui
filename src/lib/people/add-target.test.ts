import { describe, expect, it } from "vitest"
import { toAddTarget } from "@/lib/people/add-target"

describe("toAddTarget", () => {
  it("reads a value with @ after the first character as an email", () => {
    expect(toAddTarget("dana@studio.example")).toEqual({ email: "dana@studio.example" })
  })

  it("reads a value without @ as a username", () => {
    expect(toAddTarget("dana")).toEqual({ username: "dana" })
  })

  it("strips one leading @ from a username", () => {
    expect(toAddTarget("@dana")).toEqual({ username: "dana" })
  })

  it("trims whitespace before reading the value", () => {
    expect(toAddTarget("  @dana \t")).toEqual({ username: "dana" })
    expect(toAddTarget(" dana@studio.example\n")).toEqual({ email: "dana@studio.example" })
  })
})
