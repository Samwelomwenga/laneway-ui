import { Notice } from "@/components/auth/notice"
import { Button } from "@/components/ui/button"
import { apiErrorCopy } from "@/hooks/use-api-error"
import { cn } from "@/lib/utils"

type ApiErrorNoticeProps = Readonly<{
  state: unknown
  onRetry?: () => void
  className?: string
}>

export function ApiErrorNotice({ state, onRetry, className }: ApiErrorNoticeProps) {
  if (state === null || state === undefined) {
    return null
  }
  return (
    <Notice tone="error" className={cn("max-w-120", className)}>
      {apiErrorCopy(state)}
      {onRetry && (
        <>
          {" "}
          <Button variant="link" size="inline" onClick={onRetry}>Try again</Button>
        </>
      )}
    </Notice>
  )
}
