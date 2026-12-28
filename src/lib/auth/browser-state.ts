import type { SignOutReason } from "@/lib/auth/broadcast"
import { faro } from "@grafana/faro-web-sdk"
import { forgetLastWorkspace } from "@/hooks/use-last-workspace"
import { forgetKick, rememberKick } from "@/lib/auth/broadcast"
import { forgetConfirmingFor } from "@/lib/auth/google-confirmation"
import { forgetGoogleStart } from "@/lib/auth/google-start"
import { forgetInvitedEmail } from "@/lib/auth/invited-email"
import { forgetPendingSignUp } from "@/lib/auth/pending-sign-up"
import { forgetAllSeen } from "@/lib/copies/seen"

function clearBrowserState(): void {
  forgetLastWorkspace()
  forgetAllSeen()
  forgetConfirmingFor()
  forgetGoogleStart()
  forgetInvitedEmail()
  forgetPendingSignUp()
  faro.api.resetSession()
}

/**
 * Runs wherever a session ends in this browser, so the next person on the device inherits nothing.
 * `kick` is why the session ended under this tab, for the sign-in notice, or `null` when this tab
 * ended it on purpose.
 */
export function endBrowserSession(kick: SignOutReason | null): void {
  clearBrowserState()
  if (kick === null) {
    forgetKick()
  }
  else {
    rememberKick(kick)
  }
}
