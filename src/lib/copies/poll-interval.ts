import type { CopyJob } from "@/types/api/copy"

type PolledJob = Pick<CopyJob, "status" | "createdAt">

const BACK_OFF_MS = [2000, 4000, 10_000]

export type PollClock = Readonly<{
  newestStart: number
  since: number
}>

export const NO_POLLS: PollClock = { newestStart: Number.NEGATIVE_INFINITY, since: 0 }

function isUnfinished({ status }: PolledJob) {
  return status === "Queued" || status === "Running"
}

export function pollInterval(jobs: readonly PolledJob[], attempt: number): number | false {
  const step = BACK_OFF_MS[Math.min(attempt, BACK_OFF_MS.length - 1)] ?? false
  return jobs.some(isUnfinished) && step
}

export function attemptsSince(clock: PollClock, jobs: readonly PolledJob[], dataUpdateCount: number): { clock: PollClock, attempt: number } {
  const newestStart = Math.max(...jobs.filter(isUnfinished).map(job => Date.parse(job.createdAt)))
  const started = newestStart > clock.newestStart
  const next = started
    ? { newestStart, since: dataUpdateCount }
    : clock
  return { clock: next, attempt: dataUpdateCount - next.since }
}
