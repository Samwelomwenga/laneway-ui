import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { signOut } from "@/app/(protected)/actions"

vi.hoisted(() => {
  vi.stubEnv("LANEWAY_API_URL", "http://api.test:8080")
})

const incoming = new Headers({ cookie: "__Host-Http-lnw_access=access; __Host-Http-lnw_refresh=refresh" })

const cookieJar = {
  set: vi.fn(),
  delete: vi.fn(),
}

vi.mock("next/headers", () => ({
  headers: async () => incoming,
  cookies: async () => cookieJar,
}))

const CLEARED = [
  "__Host-Http-lnw_access=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Lax",
  "__Host-Http-lnw_refresh=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Strict",
]

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
  cookieJar.set.mockReset()
  cookieJar.delete.mockReset()
})

describe("signOut", () => {
  it("posts to the API with the session's cookies and relays the clear", async () => {
    const reply = new Response(null, { status: 204 })
    for (const line of CLEARED) {
      reply.headers.append("set-cookie", line)
    }
    fetchMock.mockResolvedValue(reply)

    await expect(signOut()).resolves.toEqual({ status: "signedOut" })

    const [input, init] = fetchMock.mock.lastCall!
    const sent = new Request(input, init)
    expect(sent.url).toBe("http://api.test:8080/api/v1/auth/sign-out")
    expect(sent.method).toBe("POST")
    expect(sent.headers.get("cookie")).toBe("__Host-Http-lnw_access=access; __Host-Http-lnw_refresh=refresh")
    expect(cookieJar.delete).toHaveBeenCalledWith(expect.objectContaining({ name: "__Host-Http-lnw_access" }))
    expect(cookieJar.delete).toHaveBeenCalledWith(expect.objectContaining({ name: "__Host-Http-lnw_refresh" }))
  })

  it("fails and keeps the cookies when the API errors", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }))

    await expect(signOut()).resolves.toEqual({ status: "failed" })
    expect(cookieJar.delete).not.toHaveBeenCalled()
  })

  it("counts a session that already ended as signed out and relays any clear", async () => {
    const reply = new Response(null, { status: 401 })
    reply.headers.append("set-cookie", CLEARED[1]!)
    fetchMock.mockResolvedValue(reply)

    await expect(signOut()).resolves.toEqual({ status: "signedOut" })
    expect(cookieJar.delete).toHaveBeenCalledWith(expect.objectContaining({ name: "__Host-Http-lnw_refresh" }))
  })

  it("fails when the API can't be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"))

    await expect(signOut()).resolves.toEqual({ status: "failed" })
  })
})
