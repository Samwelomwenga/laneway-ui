import { cn } from "@/lib/utils"

export function RefusalLines({ messages, className }: Readonly<{ messages: string[], className?: string }>) {
  if (messages.length === 0)
    return null
  return (
    <div role="alert" className={cn("text-meta text-destructive", className)}>
      <ul className="flex flex-col gap-0.5">
        {messages.map(message => <li key={message}>{message}</li>)}
      </ul>
    </div>
  )
}
