import type { CopyJob } from "@/types/api/copy"

const FINISHED = new Set<CopyJob["status"]>(["Succeeded", "Failed"])

export function isFinished(status: CopyJob["status"]): boolean {
  return FINISHED.has(status)
}

export function newlyFinished(previous: readonly CopyJob[], next: readonly CopyJob[]): CopyJob[] {
  const wasFinished = new Set(previous.filter(job => isFinished(job.status)).map(job => job.id))
  return next.filter(job => isFinished(job.status) && !wasFinished.has(job.id))
}
