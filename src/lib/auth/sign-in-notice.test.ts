import { describe, expect, it } from "vitest"
import { signInNotice } from "@/lib/auth/sign-in-notice"

describe("signInNotice", () => {
  it("shows the ended copy for a tab kicked with reason ended", () => {
    const notice = signInNotice("ended")

    expect(notice?.reason).toBe("ended")
    expect(notice?.title).toBe("Your session ended.")
    expect(notice?.body).toBe("That happens after you sign out everywhere, change or reset your password, or leave this device unused for a week. If none of that was you, change your password after you sign in.")
  })

  it("shows the signed-out copy for a tab kicked with reason signed-out", () => {
    const notice = signInNotice("signed-out")

    expect(notice?.reason).toBe("signed-out")
    expect(notice?.title).toBe("You're signed out.")
    expect(notice?.body).toBe("You signed out in another tab, or it's been 30 days since you signed in on this device.")
  })

  it("shows nothing when the tab wasn't kicked", () => {
    expect(signInNotice(null)).toBeNull()
  })
})
