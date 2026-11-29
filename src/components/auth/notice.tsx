import { cn } from "@/lib/utils"

type NoticeProps = Readonly<{
  tone?: "neutral" | "error"
  className?: string
  children: React.ReactNode
}>

export function Notice({ tone = "neutral", className, children }: NoticeProps) {
  return (
    <div
      role={tone === "error"
        ? "alert"
        : "status"}
      className={cn(
        "rounded-card border px-3.5 py-3 text-body text-pretty",
        tone === "error"
          ? "border-destructive/40 bg-destructive/6"
          : "border-border bg-secondary",
        className,
      )}
    >
      {children}
    </div>
  )
}
