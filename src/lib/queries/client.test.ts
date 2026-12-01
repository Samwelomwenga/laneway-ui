import { MutationObserver, QueryObserver } from "@tanstack/react-query"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { toastManager } from "@/components/ui/toast"
import { ApiError, NetworkError, SessionEndedError } from "@/lib/api/errors"
import { sessionStarted } from "@/lib/auth/session-ended"
import { getQueryClient, setQueryRouter } from "@/lib/queries/client"
import { memoryStorage } from "@/test/storage"

const router = {
  replace: vi.fn<(href: string) => void>(),
}

const queryClient = getQueryClient()
const addToast = vi.spyOn(toastManager, "add")

function apiError(status: number) {
  return new ApiError({
    status,
    message: "From the API",
    errors: status === 400
      ? [
          { field: "newPassword", code: "tooShort", message: "Short" },
        ]
      : [],
    traceId: null,
    retryAfterSeconds: null,
  })
}

async function runMutation(options: ConstructorParameters<typeof MutationObserver<unknown, Error, string>>[1], variables = "v"): Promise<void> {
  const observer = new MutationObserver<unknown, Error, string>(queryClient, options)
  await observer.mutate(variables).catch(() => {})
}

async function runQuery(queryFn: () => Promise<unknown>, key = "q"): Promise<void> {
  const observer = new QueryObserver(queryClient, {
    queryKey: [key],
    queryFn,
    retryDelay: 0,
  })
  const unsubscribe = observer.subscribe(() => {})
  await vi.waitFor(() => expect(observer.getCurrentResult().fetchStatus).toBe("idle"))
  unsubscribe()
}

function storedLostChanges(): string[] {
  const entries = JSON.parse(sessionStorage.getItem("lnw:lost-changes") ?? "[]") as { description: string }[]
  return entries.map(entry => entry.description)
}

beforeEach(() => {
  vi.stubGlobal("sessionStorage", memoryStorage())
  history.replaceState(null, "", "/settings/sessions?tab=1")
  addToast.mockReturnValue("toast-id")
  setQueryRouter(router)
  sessionStarted()
})

afterEach(() => {
  vi.unstubAllGlobals()
  queryClient.clear()
  addToast.mockReset()
  router.replace.mockReset()
})

describe("the ended handler", () => {
  it("records the first mutation's change, clears the cache, and goes to sign-in once", async () => {
    queryClient.setQueryData(["sessions"], ["cached"])
    const lostChange = (name: string) => `End the session on ${name}`

    await runMutation({
      mutationFn: async () => Promise.reject(new SessionEndedError()),
      meta: { lostChange },
    }, "Firefox")
    await runMutation({
      mutationFn: async () => Promise.reject(new SessionEndedError()),
      meta: { lostChange },
    }, "Safari")

    expect(storedLostChanges()).toEqual(["End the session on Firefox", "End the session on Safari"])
    expect(queryClient.getQueryData(["sessions"])).toBeUndefined()
    expect(router.replace).toHaveBeenCalledOnce()
    expect(router.replace).toHaveBeenCalledWith("/sign-in?returnTo=%2Fsettings%2Fsessions%3Ftab%3D1")
  })

  it("skips a mutation with meta.endsSession", async () => {
    await runMutation({
      mutationFn: async () => Promise.reject(new SessionEndedError()),
      meta: {
        endsSession: true,
        lostChange: () => "Sign out",
      },
    })

    expect(router.replace).not.toHaveBeenCalled()
    expect(storedLostChanges()).toEqual([])
  })

  it("takes a query's SessionEndedError the same way, with no description", async () => {
    await runQuery(async () => Promise.reject(new SessionEndedError()))

    expect(router.replace).toHaveBeenCalledOnce()
    expect(storedLostChanges()).toEqual([])
  })

  it("goes to sign-in again once a new session starts", async () => {
    await runQuery(async () => Promise.reject(new SessionEndedError()), "first")
    sessionStarted()
    await runQuery(async () => Promise.reject(new SessionEndedError()), "second")

    expect(router.replace).toHaveBeenCalledTimes(2)
  })
})

describe("query retries", () => {
  it.each([
    [
      "a 4xx",
      1,
      apiError(404),
    ],
    [
      "a SessionEndedError",
      1,
      new SessionEndedError(),
    ],
    [
      "a 5xx",
      2,
      apiError(503),
    ],
    [
      "a NetworkError",
      2,
      new NetworkError(new TypeError("x")),
    ],
  ])("sends %s %i time(s)", async (_, tries, error) => {
    const queryFn = vi.fn(async () => Promise.reject(error))

    await runQuery(queryFn)

    expect(queryFn).toHaveBeenCalledTimes(tries)
  })

  it("never retries a mutation", async () => {
    const mutationFn = vi.fn(async () => Promise.reject(apiError(503)))

    await runMutation({ mutationFn })

    expect(mutationFn).toHaveBeenCalledOnce()
  })
})

describe("toasts", () => {
  it("shows successToast on success, keyed by the mutation key", async () => {
    await runMutation({
      mutationKey: ["sessions", "end"],
      mutationFn: async () => "done",
      meta: { successToast: "Session ended." },
    })

    expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Session ended.", id: "[\"sessions\",\"end\"]" }))
  })

  it("shows errorToast with apiErrorCopy", async () => {
    await runMutation({
      mutationFn: async () => Promise.reject(apiError(400)),
      meta: { errorToast: true },
    })

    expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Use at least 8 characters.", type: "error" }))
  })

  it.each([
    [
      "a SessionEndedError",
      new SessionEndedError(),
    ],
    [
      "a 409",
      apiError(409),
    ],
  ])("never toasts %s", async (_, error) => {
    await runMutation({
      mutationFn: async () => Promise.reject(error),
      meta: { errorToast: true, endsSession: true },
    })

    expect(addToast).not.toHaveBeenCalled()
  })

  it("shows nothing without the flags", async () => {
    await runMutation({
      mutationFn: async () => "done",
    })
    await runMutation({
      mutationFn: async () => Promise.reject(apiError(400)),
    })

    expect(addToast).not.toHaveBeenCalled()
  })
})
