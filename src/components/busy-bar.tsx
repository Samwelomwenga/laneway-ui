import { cn } from "@/lib/utils"

export function BusyBar({ label, className }: Readonly<{ label: string, className?: string }>) {
  return (
    <div role="progressbar" aria-label={label} className={cn("h-1 overflow-hidden bg-primary/20", className)}>
      <div className="h-full w-1/3 animate-indeterminate bg-primary motion-reduce:w-full motion-reduce:animate-pulse" />
    </div>
  )
}
