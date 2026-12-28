import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { updateProfile } from "@/lib/api/profile"

const PHOTO = "https://lh3.googleusercontent.com/a/ada"

const EDITABLE = {
  username: "ada",
  firstName: "Ada",
  lastName: "Odhiambo",
  language: "en-KE",
  timeZone: "Africa/Nairobi",
  location: "Nairobi",
  phoneNumber: "+254700000000",
  bio: "Keeps the roadmap honest.",
  profilePictureUrl: PHOTO,
}

const READ_ONLY = {
  id: "ada-id",
  email: "ada@laneway.test",
  pendingEmail: null,
  pendingEmailExpiresAt: null,
  deletionDate: null,
  hasPassword: true,
  googleLinkedAt: null,
  googleUnlinkableAt: null,
}

const fetchMock = vi.fn<typeof fetch>()

function reply(data: object): Response {
  return Response.json({
    success: true,
    message: "",
    data,
    statusCode: 200,
    errors: null,
  })
}

function sent() {
  return fetchMock.mock.calls.map(([url, init]) => ({
    call: `${init?.method} ${String(url)}`,
    body: typeof init?.body === "string"
      ? JSON.parse(init.body) as unknown
      : undefined,
  }))
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock)
  fetchMock.mockImplementation(async () => reply({
    ...READ_ONLY,
    ...EDITABLE,
  }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

describe("updateProfile", () => {
  it("removes the picture and sends every other field back as it was", async () => {
    await updateProfile({ profilePictureUrl: null })

    expect(sent()).toEqual([
      { call: "GET /api/v1/profile", body: undefined },
      {
        call: "PUT /api/v1/profile",
        body: { ...EDITABLE, profilePictureUrl: null },
      },
    ])
  })

  it("keeps the picture when something else changes", async () => {
    await updateProfile({ bio: "On leave." })

    expect(sent().at(-1)?.body).toEqual({ ...EDITABLE, bio: "On leave." })
  })
})
