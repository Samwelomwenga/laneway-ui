import { MutationObserver, QueryObserver } from "@tanstack/react-query"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { toastManager } from "@/components/ui/toast"
import { ApiError, NetworkError, SessionEndedError } from "@/lib/api/errors"
import { readLostChanges } from "@/lib/auth/lost-changes"
import { signedInPageLoaded } from "@/lib/auth/session-ended"
import { getQueryClient, setQueryRouter } from "@/lib/queries/client"
import { reportError } from "@/lib/telemetry/browser-report"
import { memoryStorage } from "@/test/storage"

vi.mock("@/lib/telemetry/browser-report", () => ({
  reportError: vi.fn(),
}))

const API_TRACE_ID = "4bf92f3577b34da6a3ce929d0e0e4736"

const router = {
  replace: vi.fn<(href: string) => void>(),
}

const queryClient = getQueryClient()
const addToast = vi.spyOn(toastManager, "add")

function apiError(status: number, traceId: string | null = null) {
  return new ApiError({
    status,
    message: "From the API",
    errors: status === 400
      ? [
          { field: "newPassword", code: "tooShort", message: "Short" },
        ]
      : [],
    traceId,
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

const OWNER_ID = "sam-id"

function storedLostChanges(): string[] {
  return readLostChanges(OWNER_ID)
}

beforeEach(() => {
  vi.stubGlobal("sessionStorage", memoryStorage())
  history.replaceState(null, "", "/settings/sessions?tab=1")
  addToast.mockReturnValue("toast-id")
  setQueryRouter(router)
  signedInPageLoaded()
})

afterEach(() => {
  vi.unstubAllGlobals()
  queryClient.clear()
  addToast.mockReset()
  router.replace.mockReset()
  vi.mocked(reportError).mockReset()
})

describe("the ended handler", () => {
  it("records the signed-in user's changes, clears the cache, and goes to sign-in once", async () => {
    queryClient.setQueryData(["sessions"], ["cached"])
    queryClient.setQueryData(["profile", "me"], { id: OWNER_ID })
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

  it("records nothing when no profile was loaded to name the owner", async () => {
    await runMutation({
      mutationFn: async () => Promise.reject(new SessionEndedError()),
      meta: {
        lostChange: () => "Rename Review",
      },
    })

    expect(sessionStorage.getItem("lnw:lost-changes")).toBeNull()
    expect(router.replace).toHaveBeenCalledOnce()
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
    signedInPageLoaded()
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

describe("error reports", () => {
  it("reports a query's 5xx once, after its retry", async () => {
    const error = apiError(503, API_TRACE_ID)
    const queryFn = vi.fn(async () => Promise.reject(error))

    await runQuery(queryFn)

    expect(queryFn).toHaveBeenCalledTimes(2)
    expect(reportError).toHaveBeenCalledExactlyOnceWith(error, { source: "api", status: "503", apiTraceId: API_TRACE_ID })
  })

  it("reports a mutation's 5xx, with no trace id when the API sent none", async () => {
    const error = apiError(500)

    await runMutation({
      mutationFn: async () => Promise.reject(error),
    })

    expect(reportError).toHaveBeenCalledExactlyOnceWith(error, { source: "api", status: "500" })
  })

  it.each([
    [
      "a 4xx",
      apiError(409, API_TRACE_ID),
    ],
    [
      "a NetworkError",
      new NetworkError(new TypeError("x")),
    ],
    [
      "a SessionEndedError",
      new SessionEndedError(),
    ],
  ])("never reports %s", async (_, error) => {
    await runQuery(async () => Promise.reject(error), "unreported")
    await runMutation({
      mutationFn: async () => Promise.reject(error),
      meta: { endsSession: true },
    })

    expect(reportError).not.toHaveBeenCalled()
  })
})
