import type { CopyJobStatus } from "@/types/api/copy"
import { describe, expect, it } from "vitest"
import { attemptsSince, NO_POLLS, pollInterval } from "@/lib/copies/poll-interval"

function job(status: CopyJobStatus, createdAt = "2026-12-13T10:00:00Z") {
  return { status, createdAt }
}

describe("pollInterval", () => {
  it("stops when no job is queued or running", () => {
    expect(pollInterval([], 0)).toBe(false)
    expect(pollInterval([
      job("Succeeded"),
      job("Failed"),
    ], 0)).toBe(false)
  })

  it("backs off from 2 seconds to 4 and then 10 for every later poll", () => {
    const jobs = [
      job("Running"),
      job("Succeeded"),
    ]
    expect([0, 1, 2, 3, 9].map(attempt => pollInterval(jobs, attempt))).toEqual([2000, 4000, 10_000, 10_000, 10_000])
  })

  it("polls a queued job too", () => {
    expect(pollInterval([
      job("Queued"),
    ], 0)).toBe(2000)
  })
})

describe("attemptsSince", () => {
  it("counts the polls since the first unfinished job showed up", () => {
    const running = [
      job("Running"),
    ]
    const first = attemptsSince(NO_POLLS, running, 1)
    expect(first.attempt).toBe(0)
    const later = attemptsSince(first.clock, running, 3)
    expect(later.attempt).toBe(2)
  })

  it("starts over when a newer job starts", () => {
    const older = job("Running", "2026-12-13T10:00:00Z")
    const { clock } = attemptsSince(attemptsSince(NO_POLLS, [older], 1).clock, [older], 4)
    const newer = job("Queued", "2026-12-13T10:05:00Z")
    expect(attemptsSince(clock, [newer, older], 5).attempt).toBe(0)
  })

  it("keeps counting when the newest job finishes and an older one still runs", () => {
    const older = job("Running", "2026-12-13T10:00:00Z")
    const newer = job("Running", "2026-12-13T10:05:00Z")
    const { clock } = attemptsSince(NO_POLLS, [newer, older], 1)
    const finished = { ...newer, status: "Succeeded" as const }
    expect(attemptsSince(clock, [finished, older], 3).attempt).toBe(2)
  })
})
