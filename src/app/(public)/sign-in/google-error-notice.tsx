import { Notice } from "@/components/auth/notice"
import { ResendVerificationForm } from "@/components/email-link/resend-verification-form"

type GoogleErrorNoticeProps = Readonly<{ googleError: string | string[] | undefined }>

/** laneway-api's Google start and callback routes put these codes in their redirect to `/sign-in`. */
export function GoogleErrorNotice({ googleError }: GoogleErrorNoticeProps) {
  switch (googleError) {
    case "cancelled":
      return <Notice className="mt-section-gap">You didn't finish with Google. Try again, or sign in with your email.</Notice>
    case "emailNotVerified":
      return (
        <Notice className="mt-section-gap">
          <p className="mb-3">Confirm your email first. Open the link we sent when you signed up, or get a new one.</p>
          <ResendVerificationForm variant="secondary" />
        </Notice>
      )
    case "emailInUse":
      return (
        <Notice tone="error" className="mt-section-gap">
          A Laneway user already has this email. Sign in with your password, then link Google in settings.
        </Notice>
      )
    case "tooManyRequests":
      return <Notice tone="error" className="mt-section-gap">Too many tries with Google. Wait a minute, then try again.</Notice>
    case "failed":
      return <Notice tone="error" className="mt-section-gap">Google sign-in didn't work. Try again.</Notice>
    case undefined:
    default:
      return null
  }
}
