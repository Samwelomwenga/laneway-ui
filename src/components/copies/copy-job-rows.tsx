import type { CopyJobStatus } from "@/types/api/copy"
import type { CopyJobRow } from "@/types/copies"
import { AlertCircleIcon, CheckmarkCircle02Icon, Loading03Icon } from "@hugeicons/core-free-icons"
import Link from "next/link"
import { Icon } from "@/components/icon"
import { Button, buttonVariants } from "@/components/ui/button"
import { isFinished } from "@/lib/copies/newly-finished"
import { cn } from "@/lib/utils"

const STATUS = {
  Queued: { label: "Waiting", icon: Loading03Icon, tone: "text-muted-foreground" },
  Running: { label: "Copying", icon: Loading03Icon, tone: "text-muted-foreground" },
  Succeeded: { label: "Done", icon: CheckmarkCircle02Icon, tone: "text-success" },
  Failed: { label: "Failed", icon: AlertCircleIcon, tone: "text-destructive" },
} as const satisfies Record<CopyJobStatus, object>

function detail(job: CopyJobRow) {
  if (job.status === "Failed")
    return job.error
  if (job.status === "Succeeded")
    return `In ${job.destinationName}.`
  return `Into ${job.destinationName}. Nothing shows up until the whole copy lands. You can leave this page.`
}

function JobStatus({ status }: Readonly<{ status: CopyJobStatus }>) {
  const { label, icon, tone } = STATUS[status]
  return (
    <span className={cn("flex items-center gap-1.5 text-meta", tone)}>
      <Icon icon={icon} className={cn(!isFinished(status) && "animate-spin motion-reduce:animate-none")} />
      {label}
    </span>
  )
}

function JobRow({ job, onDismiss }: Readonly<{ job: CopyJobRow, onDismiss: (jobId: string) => void }>) {
  return (
    <li className="flex flex-col gap-1 rounded-card bg-card p-3 shadow-card">
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-card-title">
          {job.sourceName === undefined
            ? `${job.kind} copy`
            : `${job.kind}: ${job.sourceName}`}
        </p>
        <JobStatus status={job.status} />
      </div>
      <p className="text-meta text-muted-foreground">{detail(job)}</p>
      {isFinished(job.status) && (
        <div className="flex gap-2">
          {job.openHref !== undefined && (
            <Link href={job.openHref} className={buttonVariants({ variant: "secondary" })}>Open board</Link>
          )}
          <Button variant="ghost" onClick={() => onDismiss(job.id)}>Dismiss</Button>
        </div>
      )}
    </li>
  )
}

type CopyJobRowsProps = Readonly<{
  jobs: CopyJobRow[]
  onDismiss: (jobId: string) => void
  onShown: () => void
}>

/** `onShown` runs whenever the rows reach the screen, including when a job's status changes under an open menu. */
export function CopyJobRows({ jobs, onDismiss, onShown }: CopyJobRowsProps) {
  if (jobs.length === 0)
    return null
  return (
    <ul ref={() => onShown()} aria-label="Copies" className="flex flex-col gap-2 px-3 pt-2">
      {jobs.map(job => <JobRow key={job.id} job={job} onDismiss={onDismiss} />)}
    </ul>
  )
}
