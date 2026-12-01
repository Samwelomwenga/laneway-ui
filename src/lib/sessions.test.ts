import type { Session } from "@/types/api/auth"
import { describe, expect, it } from "vitest"
import { signedOutSessions } from "@/lib/sessions"

function session(id: string, userAgent: string, current = false): Session {
  return {
    id,
    createdAt: "2026-11-01T09:00:00Z",
    lastUsedAt: "2026-11-29T09:00:00Z",
    expiresAt: "2026-12-01T09:00:00Z",
    userAgent,
    current,
  }
}

const thisDevice = session("s1", "Firefox on Linux", true)
const phone = session("s2", "Safari on iPhone")
const laptop = session("s3", "Chrome on Windows")

describe("signedOutSessions", () => {
  it("lists the other devices that were signed in before and are gone after", () => {
    expect(signedOutSessions([thisDevice, phone, laptop], [thisDevice])).toEqual([phone, laptop])
  })

  it("never lists this device, even when it's missing afterwards", () => {
    expect(signedOutSessions([thisDevice, phone], [])).toEqual([phone])
  })

  it("leaves out a device that signed in between the two reads", () => {
    const tablet = session("s4", "Chrome on Android")
    expect(signedOutSessions([thisDevice, phone], [thisDevice, tablet])).toEqual([phone])
  })

  it("keeps a device that is still signed in afterwards", () => {
    expect(signedOutSessions([thisDevice, phone, laptop], [thisDevice, laptop])).toEqual([phone])
  })
})
