import { afterEach, describe, expect, it, vi } from "vitest"
import { downloadDataExport } from "@/lib/api/data-export"
import { ExportDroppedError, NetworkError } from "@/lib/api/errors"
import { exportRefusalCopy, noExportsLeftCopy } from "@/lib/auth/export-copy"
import { apiError } from "@/test/api-errors"

function answerWith(body: ReadableStream<Uint8Array>): void {
  vi.stubGlobal("fetch", async () => new Response(body, {
    headers: { "content-disposition": "attachment; filename=laneway-data-export-2026-12-26.zip" },
  }))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("downloadDataExport", () => {
  it("counts the bytes as they arrive and names the file laneway-api names", async () => {
    answerWith(new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array([1, 2, 3]))
        controller.enqueue(new Uint8Array([4, 5]))
        controller.close()
      },
    }))
    const events: (number | "accepted")[] = []

    const file = await downloadDataExport("olive kettle", {
      signal: new AbortController().signal,
      onAccepted: () => events.push("accepted"),
      onReceived: totalBytes => events.push(totalBytes),
    })

    expect(events).toEqual(["accepted", 3, 5])
    expect(file.name).toBe("laneway-data-export-2026-12-26.zip")
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4, 5]))
  })

  it("says the export dropped when the connection breaks partway", async () => {
    const broken = new TypeError("network error")
    let sent = false
    answerWith(new ReadableStream({
      pull(controller) {
        if (sent) {
          controller.error(broken)
          return
        }
        sent = true
        controller.enqueue(new Uint8Array([1, 2, 3]))
      },
    }))

    await expect(downloadDataExport("olive kettle", {
      signal: new AbortController().signal,
      onAccepted: () => {},
      onReceived: () => {},
    })).rejects.toMatchObject({ name: "ExportDroppedError", cause: broken })
  })
})

describe("exportRefusalCopy", () => {
  it.each([
    [
      "a download already running",
      apiError(409, [
        { field: null, code: "exportRunning" },
      ]),
      "A download of your data is already running, maybe in another tab. Wait for it to finish, then try again.",
    ],
    [
      "the 429 for five starts a day",
      apiError(429, [
        { field: null, code: "tooManyExports" },
      ], 3600),
      "You've started 5 downloads in the last 24 hours. Try again later.",
    ],
    [
      "a busy server",
      apiError(503, [
        { field: null, code: "exportsBusy" },
      ], 30),
      "Laneway is busy with other downloads. Try again in about 30 seconds.",
    ],
    [
      "a dropped connection",
      new ExportDroppedError(new TypeError("network error")),
      "The download stopped before it finished. Start it again. It counted as one of your 5 a day.",
    ],
  ])("words %s", (_, error, copy) => {
    expect(exportRefusalCopy(error)).toBe(copy)
  })

  it.each([
    [
      "the 429 for wrong passwords",
      apiError(429, [
        { field: null, code: "tooManyRequests" },
      ], 60),
    ],
    [
      "a wrong password",
      apiError(400, [
        { field: "password", code: "wrongPassword" },
      ]),
    ],
    [
      "a failed fetch",
      new NetworkError(new TypeError("offline")),
    ],
  ])("leaves %s to the password form", (_, error) => {
    expect(exportRefusalCopy(error)).toBeNull()
  })

  it("still says a fifth download stopped when none are left", () => {
    expect(noExportsLeftCopy("Dec 27, 3:30 PM UTC", new ExportDroppedError(null)))
      .toBe("The download stopped before it finished. You've started 5 downloads in the last 24 hours. You can start another after Dec 27, 3:30 PM UTC.")
  })
})
