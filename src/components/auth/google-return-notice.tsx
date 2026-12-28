import type { GoogleReturn } from "@/types/auth"
import { Notice } from "@/components/auth/notice"

type GoogleReturnNoticeProps = Readonly<{
  googleReturn: GoogleReturn
  purpose: "link" | "confirm"
  className?: string
}>

/** `purpose` picks the wording, because laneway-api's codes don't say which trip to Google they came from. */
export function GoogleReturnNotice({ googleReturn, purpose, className = "mb-6 max-w-120" }: GoogleReturnNoticeProps) {
  if (googleReturn.linked) {
    return <Notice className={className}>Google is linked. You can sign in with it from now on. We emailed you about it.</Notice>
  }
  const linking = purpose === "link"
  switch (googleReturn.error) {
    case "linkedElsewhere":
      return (
        <Notice tone="error" className={className}>
          Another Laneway user already has that Google account linked. Pick a different one, or unlink it there first.
        </Notice>
      )
    case "wrongAccount":
      return (
        <Notice tone="error" className={className}>
          That isn't the Google account linked to you. Confirm with the one you sign in with.
        </Notice>
      )
    case "cancelled":
      return (
        <Notice className={className}>
          {linking
            ? "You didn't finish with Google, so nothing was linked."
            : "You didn't finish with Google, so nothing changed."}
        </Notice>
      )
    case "tooManyRequests":
      return <Notice tone="error" className={className}>Too many tries with Google. Wait a minute, then try again.</Notice>
    case "failed":
      return (
        <Notice tone="error" className={className}>
          {linking
            ? "Google didn't link. Try again."
            : "We couldn't confirm it with Google. Try again."}
        </Notice>
      )
    case null:
    default:
      return null
  }
}
