import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { signIn, verifyEmail } from "@/lib/api/auth"
import { apiClient } from "@/lib/api/client"
import { FakeLocks } from "@/test/locks"
import { memoryStorage } from "@/test/storage"

const fetchMock = vi.fn<typeof fetch>()

let locks: FakeLocks

function reply(status: number, code = "none"): Response {
  return Response.json({
    success: status < 400,
    message: "",
    data: null,
    statusCode: status,
    errors: status < 400
      ? null
      : [
          { field: null, code, message: "" },
        ],
  }, { status })
}

function sentPaths(): string[] {
  return fetchMock.mock.calls.map(([input]) => String(input).replace("/api/v1", ""))
}

beforeEach(() => {
  locks = new FakeLocks()
  vi.stubGlobal("fetch", fetchMock)
  vi.stubGlobal("navigator", { locks })
  vi.stubGlobal("localStorage", memoryStorage())
  vi.stubGlobal("sessionStorage", memoryStorage())
  vi.useFakeTimers({
    now: 1_000,
    toFake: ["Date"],
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  fetchMock.mockReset()
})

describe.each([
  [
    "signIn",
    "/auth/sign-in",
    async () => signIn({ email: "sam@laneway.test", password: "correct horse" }),
  ],
  [
    "verifyEmail",
    "/auth/verify-email",
    async () => verifyEmail({ token: "t" }),
  ],
])("%s", (_, path, startSession) => {
  it("waits for another tab's refresh to finish before it sends", async () => {
    fetchMock.mockResolvedValue(reply(200))
    const { release } = await locks.holdAsAnotherTab("lnw:refresh")

    const started = startSession()
    await vi.waitFor(() => expect(locks.requested).toHaveLength(2))
    expect(sentPaths()).toEqual([])
    release()

    await started
    expect(sentPaths()).toEqual([path])
  })

  function holdSessionCall(): { answer: (response: Response) => void } {
    const held = Promise.withResolvers<Response>()
    let reads = 0
    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (url.endsWith(path)) {
        return held.promise
      }
      if (url.endsWith("/boards")) {
        reads += 1
        return reply(reads === 1
          ? 401
          : 200)
      }
      return reply(200)
    })
    return { answer: held.resolve }
  }

  async function readBoardsMeanwhile(): Promise<{ read: Promise<unknown> }> {
    await vi.waitFor(() => expect(sentPaths()).toEqual([path]))
    const read = apiClient.get("/boards")
    await vi.waitFor(() => expect(locks.requested).toHaveLength(2))
    expect(sentPaths()).toEqual([path, "/boards"])
    return { read }
  }

  it("holds back a refresh until the reply, then skips it, because the new cookies are fresh", async () => {
    const { answer } = holdSessionCall()
    const started = startSession()
    const { read } = await readBoardsMeanwhile()

    vi.setSystemTime(Date.now() + 1_000)
    answer(reply(200))

    await Promise.all([started, read])
    expect(sentPaths()).toEqual([path, "/boards", "/boards"])
  })

  it("lets a waiting refresh run when the API refuses the call, because the old session is still live", async () => {
    const { answer } = holdSessionCall()
    const refused = startSession().catch((error: unknown) => error)
    const { read } = await readBoardsMeanwhile()

    answer(reply(400, "invalidToken"))

    await expect(refused).resolves.toMatchObject({ name: "ApiError", status: 400 })
    await read
    expect(sentPaths()).toEqual([
      path,
      "/boards",
      "/auth/refresh",
      "/boards",
    ])
  })
})
