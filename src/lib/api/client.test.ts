import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { apiClient } from "@/lib/api/client"
import { FakeLocks } from "@/test/locks"
import { memoryStorage } from "@/test/storage"

type Reply = Response | Error | (() => Response | Promise<Response>)

const fetchMock = vi.fn<typeof fetch>()

function envelope(status: number, data: unknown = null, errors: { field: string | null, code: string, message: string }[] = [], headers?: HeadersInit): Response {
  return Response.json({
    success: status < 400,
    message: status < 400
      ? "OK"
      : "Nope",
    data,
    statusCode: status,
    errors,
    traceId: "trace-1",
  }, { status, headers })
}

function replies(...queue: Reply[]) {
  fetchMock.mockImplementation(async () => {
    const next = queue.shift()
    if (next === undefined) {
      throw new Error("fetch called more often than the test expected")
    }
    if (next instanceof Error) {
      throw next
    }
    return typeof next === "function"
      ? next()
      : next
  })
}

function sent(call: number): { url: string, init: RequestInit } {
  const [input, init] = fetchMock.mock.calls[call] ?? []
  return {
    url: String(input),
    init: init ?? {},
  }
}

const REFRESH_URL = "/api/v1/auth/refresh"

let locks: FakeLocks

beforeEach(() => {
  locks = new FakeLocks()
  vi.stubGlobal("fetch", fetchMock)
  vi.stubGlobal("navigator", { locks })
  vi.stubGlobal("localStorage", memoryStorage())
  vi.stubGlobal("sessionStorage", memoryStorage())
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  fetchMock.mockReset()
})

function refreshPosts(): number {
  return fetchMock.mock.calls.filter(([input]) => String(input) === REFRESH_URL).length
}

function expired() {
  return envelope(401, null, [
    { field: null, code: "notAuthenticated", message: "Expired" },
  ])
}

describe("apiClient requests", () => {
  it("sends Accept and the CSRF header on a GET, to a relative URL with the params", async () => {
    replies(envelope(200, { available: true }))

    await apiClient.get("/auth/username-available", {
      params: { username: "sam" },
    })

    const { url, init } = sent(0)
    expect(url).toBe("/api/v1/auth/username-available?username=sam")
    expect(init.method).toBe("GET")
    const headers = new Headers(init.headers)
    expect(headers.get("accept")).toBe("application/json")
    expect(headers.get("x-laneway-csrf")).toBe("1")
    expect(headers.has("content-type")).toBe(false)
    expect(init.body).toBeUndefined()
  })

  it("sends a JSON body with its content type", async () => {
    replies(envelope(200))

    await apiClient.post("/auth/change-password", { currentPassword: "a", newPassword: "b" })

    const { init } = sent(0)
    expect(init.method).toBe("POST")
    expect(new Headers(init.headers).get("content-type")).toBe("application/json")
    expect(init.body).toBe("{\"currentPassword\":\"a\",\"newPassword\":\"b\"}")
  })

  it("sends a FormData body untouched, with the CSRF header and no content type", async () => {
    replies(envelope(201))
    const form = new FormData()
    form.append("file", new File(["hi"], "notes.txt"))

    await apiClient.post("/cards/c1/attachments", form)

    const { init } = sent(0)
    const headers = new Headers(init.headers)
    expect(init.body).toBe(form)
    expect(headers.has("content-type")).toBe(false)
    expect(headers.get("x-laneway-csrf")).toBe("1")
  })

  it("passes the signal through", async () => {
    replies(envelope(200))
    const controller = new AbortController()

    await apiClient.get("/auth/sessions", { signal: controller.signal })

    expect(sent(0).init.signal).toBe(controller.signal)
  })
})

describe("apiClient results", () => {
  it("unwraps data from a 2xx", async () => {
    replies(envelope(200, [
      { id: "s1" },
    ]))

    await expect(apiClient.get("/auth/sessions")).resolves.toEqual([
      { id: "s1" },
    ])
  })

  it("returns undefined on a 204", async () => {
    replies(new Response(null, { status: 204 }))

    await expect(apiClient.post("/auth/sign-out-everywhere")).resolves.toBeUndefined()
  })

  it("throws ApiError with the reply's fields on a non-2xx", async () => {
    const errors = [
      { field: "newPassword", code: "tooShort", message: "Too short" },
    ]
    replies(envelope(400, null, errors))

    await expect(apiClient.post("/auth/change-password", {})).rejects.toMatchObject({
      name: "ApiError",
      status: 400,
      message: "Nope",
      errors,
      traceId: "trace-1",
      retryAfterSeconds: null,
    })
  })

  it.each([429, 503])("reads Retry-After on a %i", async (status) => {
    replies(envelope(status, null, [], { "retry-after": "42" }))

    await expect(apiClient.post("/auth/change-password", {})).rejects.toMatchObject({ status, retryAfterSeconds: 42 })
  })

  it("throws ApiError on a non-2xx with no JSON body", async () => {
    replies(new Response("Bad gateway", { status: 502 }))

    await expect(apiClient.get("/auth/sessions")).rejects.toMatchObject({ name: "ApiError", status: 502, errors: [] })
  })

  it("wraps a failed fetch in NetworkError", async () => {
    const failure = new TypeError("Failed to fetch")
    replies(failure)

    await expect(apiClient.get("/auth/sessions")).rejects.toMatchObject({ name: "NetworkError", cause: failure })
  })

  it("lets an AbortError through untouched", async () => {
    const abort = new DOMException("The operation was aborted.", "AbortError")
    replies(abort)

    await expect(apiClient.get("/auth/sessions")).rejects.toBe(abort)
  })
})

describe("apiClient 401 path", () => {
  it("turns a 401 into a plain ApiError with { refresh: false }", async () => {
    replies(envelope(401, null, [
      { field: null, code: "invalidCredentials", message: "No" },
    ]))

    await expect(apiClient.post("/auth/sign-in", {}, { refresh: false })).rejects.toMatchObject({ name: "ApiError", status: 401 })
    expect(refreshPosts()).toBe(0)
  })

  it("refreshes under the lock, writes refreshed-at, and retries with the same body", async () => {
    vi.useFakeTimers({
      now: 1_000,
      toFake: ["Date"],
    })
    replies(expired(), envelope(200, { accessTokenExpiresAt: "x", sessionExpiresAt: "y" }), envelope(200, { ok: 1 }))

    await expect(apiClient.post("/auth/change-email", { newEmail: "a@b.c" })).resolves.toEqual({ ok: 1 })

    expect(locks.requested).toEqual(["lnw:refresh"])
    const refresh = sent(1)
    expect(refresh.url).toBe(REFRESH_URL)
    expect(refresh.init.method).toBe("POST")
    expect(new Headers(refresh.init.headers).get("x-laneway-csrf")).toBe("1")
    expect(sent(2).init.body).toBe(sent(0).init.body)
    expect(sent(2).init.body).toBe("{\"newEmail\":\"a@b.c\"}")
    expect(localStorage.getItem("lnw:refreshed-at")).toBe("1000")
  })

  it("resends the same FormData after a refresh", async () => {
    replies(expired(), envelope(200, { accessTokenExpiresAt: "x", sessionExpiresAt: "y" }), envelope(201, { ok: 1 }))
    const form = new FormData()
    form.append("file", new File(["hi"], "notes.txt"))

    await expect(apiClient.post("/cards/c1/attachments", form)).resolves.toEqual({ ok: 1 })

    expect(sent(2).init.body).toBe(form)
    expect(new Headers(sent(2).init.headers).has("content-type")).toBe(false)
  })

  it("shares one refresh POST between two 401s in one tab", async () => {
    let finishRefresh: (response: Response) => void = () => {}
    const refreshReply = new Promise<Response>((resolve) => {
      finishRefresh = resolve
    })
    replies(expired(), expired(), async () => refreshReply, envelope(200, "a"), envelope(200, "b"))

    const first = apiClient.get("/one")
    const second = apiClient.get("/two")
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
    finishRefresh(envelope(200))

    await expect(Promise.all([first, second])).resolves.toEqual(["a", "b"])
    expect(refreshPosts()).toBe(1)
  })

  it("waits while another tab holds the lock, then skips the POST when that tab refreshed after the request left", async () => {
    vi.useFakeTimers({
      now: 1_000,
      toFake: ["Date"],
    })
    const { release } = await locks.holdAsAnotherTab("lnw:refresh")
    replies(expired(), envelope(200, "fresh"))

    const call = apiClient.get("/profile")
    await vi.waitFor(() => expect(locks.requested).toEqual(["lnw:refresh", "lnw:refresh"]))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    localStorage.setItem("lnw:refreshed-at", "2000")
    release()

    await expect(call).resolves.toBe("fresh")
    expect(refreshPosts()).toBe(0)
  })

  it("pOSTs when refreshed-at is earlier than the request", async () => {
    vi.useFakeTimers({
      now: 5_000,
      toFake: ["Date"],
    })
    localStorage.setItem("lnw:refreshed-at", "4000")
    replies(expired(), envelope(200), envelope(200, "ok"))

    await expect(apiClient.get("/profile")).resolves.toBe("ok")
    expect(refreshPosts()).toBe(1)
    expect(localStorage.getItem("lnw:refreshed-at")).toBe("5000")
  })

  it("ends the session on a 401 after the retry, with no second refresh", async () => {
    replies(expired(), envelope(200), expired())

    await expect(apiClient.get("/profile")).rejects.toMatchObject({ name: "SessionEndedError" })
    expect(refreshPosts()).toBe(1)
    expect(sessionStorage.getItem("lnw:kicked")).toBe("ended")
  })

  it("waits 500 ms on a 409, resends once, and never POSTs refresh again", async () => {
    vi.useFakeTimers()
    replies(expired(), envelope(409, null, [
      { field: null, code: "refreshSuperseded", message: "Superseded" },
    ]), envelope(200, "ok"))

    const call = apiClient.get("/profile")
    await vi.advanceTimersByTimeAsync(499)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1)

    await expect(call).resolves.toBe("ok")
    expect(refreshPosts()).toBe(1)
  })

  it("ends the session on a 401 after the 409 resend", async () => {
    vi.useFakeTimers()
    replies(expired(), envelope(409, null, [
      { field: null, code: "refreshSuperseded", message: "Superseded" },
    ]), expired())

    const call = apiClient.get("/profile")
    const settled = expect(call).rejects.toMatchObject({ name: "SessionEndedError" })
    await vi.advanceTimersByTimeAsync(500)

    await settled
    expect(refreshPosts()).toBe(1)
    expect(sessionStorage.getItem("lnw:kicked")).toBe("ended")
  })

  it.each([
    [
      "a network error",
      new TypeError("Failed to fetch"),
      "NetworkError",
    ],
    [
      "a 5xx",
      envelope(503),
      "ApiError",
    ],
    [
      "a 429",
      envelope(429, null, [], { "retry-after": "30" }),
      "ApiError",
    ],
  ])("rethrows %s from the refresh and writes no reason", async (_, refreshReply, name) => {
    replies(expired(), refreshReply)

    await expect(apiClient.get("/profile")).rejects.toMatchObject({ name })
    expect(sessionStorage.getItem("lnw:kicked")).toBeNull()
    expect(localStorage.getItem("lnw:refreshed-at")).toBeNull()
  })

  it.each([
    ["missingRefreshCookie", "signed-out"],
    ["notAuthenticated", "ended"],
  ])("writes the reason for a refresh 401 %s", async (code, reason) => {
    replies(expired(), envelope(401, null, [
      { field: null, code, message: "No" },
    ]))

    await expect(apiClient.post("/auth/sign-out")).rejects.toMatchObject({ name: "SessionEndedError" })
    expect(sessionStorage.getItem("lnw:kicked")).toBe(reason)
  })

  it("clears the browser state when a refresh 401 ends the session, and keeps the reason", async () => {
    localStorage.setItem("laneway:last-workspace", "workspace-1")
    sessionStorage.setItem("lnw:pending-signup", "sam@laneway.test")
    replies(expired(), expired())

    await expect(apiClient.get("/profile")).rejects.toMatchObject({ name: "SessionEndedError" })
    expect(localStorage.getItem("laneway:last-workspace")).toBeNull()
    expect(sessionStorage.getItem("lnw:pending-signup")).toBeNull()
    expect(sessionStorage.getItem("lnw:kicked")).toBe("ended")
  })

  it("keeps the ended reason when a later refresh finds the cookie that refresh cleared", async () => {
    const missing = envelope(401, null, [
      { field: null, code: "missingRefreshCookie", message: "No" },
    ])
    replies(expired(), expired(), expired(), missing)

    await expect(apiClient.get("/profile")).rejects.toMatchObject({ name: "SessionEndedError" })
    await expect(apiClient.get("/profile")).rejects.toMatchObject({ name: "SessionEndedError" })
    expect(sessionStorage.getItem("lnw:kicked")).toBe("ended")
  })
})
