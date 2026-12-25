import { ApiError, ExportDroppedError } from "@/lib/api/errors"
import { tooManyRequestsCopy } from "@/lib/auth/error-copy"
import { retryAfterOf } from "@/lib/auth/form-state"

/** laneway-api's `ExportAllowance.Starts`, counted over 24 hours. */
export const DAILY_EXPORTS = 5

const STOPPED = "The download stopped before it finished."

const NONE_LEFT = `You've started ${DAILY_EXPORTS} downloads in the last 24 hours.`

export function noExportsLeftCopy(nextStart: string, lastError: Error | null): string {
  const noneLeft = `${NONE_LEFT} You can start another after ${nextStart}.`
  return lastError instanceof ExportDroppedError
    ? `${STOPPED} ${noneLeft}`
    : noneLeft
}

export function exportRefusalCopy(error: Error): string | null {
  if (error instanceof ExportDroppedError) {
    return `${STOPPED} Start it again. It counted as one of your ${DAILY_EXPORTS} a day.`
  }
  if (!(error instanceof ApiError)) {
    return null
  }
  if (error.hasCode("exportRunning")) {
    return "A download of your data is already running, maybe in another tab. Wait for it to finish, then try again."
  }
  if (error.hasCode("tooManyExports")) {
    return `${NONE_LEFT} Try again later.`
  }
  if (error.hasCode("exportsBusy")) {
    return `Laneway is busy with other downloads. ${tooManyRequestsCopy(retryAfterOf(error))}`
  }
  return null
}
