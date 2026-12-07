import { Notice } from "@/components/auth/notice"
import { Button } from "@/components/ui/button"
import { apiErrorCopy } from "@/hooks/use-api-error"
import { SessionEndedError } from "@/lib/api/errors"
import { FALLBACK_ERROR_COPY } from "@/lib/auth/error-copy"
import { cn } from "@/lib/utils"

const RETRYABLE_FALLBACK_COPY = "Something went wrong."

type ApiErrorNoticeProps = Readonly<{
  state: unknown
  onRetry?: () => void
  className?: string
}>

export function ApiErrorNotice({ state, onRetry, className }: ApiErrorNoticeProps) {
  if (state === null || state === undefined || state instanceof SessionEndedError) {
    return null
  }
  const copy = apiErrorCopy(state)
  return (
    <Notice tone="error" className={cn("max-w-120", className)}>
      {onRetry && copy === FALLBACK_ERROR_COPY
        ? RETRYABLE_FALLBACK_COPY
        : copy}
      {onRetry && (
        <>
          {" "}
          <Button variant="link" size="inline" onClick={onRetry}>Try again</Button>
        </>
      )}
    </Notice>
  )
}
