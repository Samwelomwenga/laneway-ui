import { describe, expect, it } from "vitest"
import { signInNotice } from "@/lib/auth/sign-in-notice"

const ENDED_TITLE = "Your session ended."
const SIGNED_OUT_TITLE = "You're signed out."

describe("signInNotice", () => {
  it("shows the ended copy for a tab kicked with reason ended", () => {
    const notice = signInNotice({ kicked: "ended", lost: [] })

    expect(notice?.reason).toBe("ended")
    expect(notice?.title).toBe(ENDED_TITLE)
    expect(notice?.body).toBe("That happens after you sign out everywhere, change or reset your password, or leave this device unused for a week. If none of that was you, change your password after you sign in.")
  })

  it("shows the signed-out copy for a lost list", () => {
    const notice = signInNotice({
      kicked: null,
      lost: ["Add \"Check the copy\" to Review"],
    })

    expect(notice?.reason).toBe("signed-out")
    expect(notice?.title).toBe(SIGNED_OUT_TITLE)
    expect(notice?.body).toBe("You signed out in another tab, or it's been 30 days since you signed in on this device.")
  })

  it("shows the signed-out copy for a tab kicked with reason signed-out, even with nothing lost", () => {
    expect(signInNotice({ kicked: "signed-out", lost: [] })?.title).toBe(SIGNED_OUT_TITLE)
  })

  it("lets an ended kick win over a lost list", () => {
    expect(signInNotice({
      kicked: "ended",
      lost: ["Rename Review"],
    })?.title).toBe(ENDED_TITLE)
  })

  it("shows nothing when there is no kick and nothing lost", () => {
    expect(signInNotice({ kicked: null, lost: [] })).toBeNull()
  })

  it("heads one lost change in the singular", () => {
    const notice = signInNotice({
      kicked: null,
      lost: ["Rename Review"],
    })

    expect(notice?.lost).toEqual({
      heading: "This change didn't save:",
      descriptions: ["Rename Review"],
    })
  })

  it("heads several lost changes in the plural", () => {
    const notice = signInNotice({
      kicked: "ended",
      lost: ["Rename Review", "Archive Done"],
    })

    expect(notice?.lost).toEqual({
      heading: "These changes didn't save:",
      descriptions: ["Rename Review", "Archive Done"],
    })
  })

  it("lists a change once when several writes lost the same one", () => {
    const notice = signInNotice({
      kicked: null,
      lost: ["Rename Review", "Rename Review"],
    })

    expect(notice?.lost).toEqual({
      heading: "This change didn't save:",
      descriptions: ["Rename Review"],
    })
  })

  it("leaves out the lost section when nothing was lost", () => {
    expect(signInNotice({ kicked: "ended", lost: [] })?.lost).toBeNull()
  })
})
