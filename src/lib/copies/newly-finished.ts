import type { CopyJob } from "@/types/api/copy"

const FINISHED = new Set<CopyJob["status"]>(["Succeeded", "Failed"])

export function newlyFinished(previous: readonly CopyJob[], next: readonly CopyJob[]): CopyJob[] {
  const wasFinished = new Set(previous.filter(job => FINISHED.has(job.status)).map(job => job.id))
  return next.filter(job => FINISHED.has(job.status) && !wasFinished.has(job.id))
}
