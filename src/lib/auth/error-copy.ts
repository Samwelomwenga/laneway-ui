import type { ApiFieldError } from "@/types/api/errors"

export const FALLBACK_ERROR_COPY = "Something went wrong. Try again."

const COPY_BY_CODE = new Map([
  ["invalidCredentials", "Those credentials are incorrect. Give it another go."],
  ["termsNotAccepted", "That didn't save. Accept the new terms, then try again."],
  ["wrongPassword", "Incorrect password."],
  ["tooShort", "Use at least 8 characters."],
  ["tooLong", "Use 128 characters or fewer."],
  ["commonPassword", "Use a stronger password. That one is so common it's easy to guess."],
  ["containsContextWord", "Use a stronger password. Leave out your username, the part of your email before the @, and the word laneway."],
  ["breachedPassword", "Use a stronger password. That one appears in data leaks from other sites, so attackers try it first."],
  ["sameAsCurrent", "Pick a password that's different from your current one."],
  ["hasPassword", "You already have a password."],
  ["hasGoogleLink", "Google is already linked."],
  ["noGoogleLink", "Google isn't linked anymore."],
  ["undoNeedsGoogle", "Google is how you'd undo an email change right now, so you can't unlink it yet."],
  ["googleUnavailable", "Couldn't reach Google. Try again."],
])

export function copyForError({ field, code }: Pick<ApiFieldError, "field" | "code">): string {
  if (code === "duplicate") {
    return field === "newEmail"
      ? "Another user already signs in with that email."
      : FALLBACK_ERROR_COPY
  }
  return COPY_BY_CODE.get(code) ?? FALLBACK_ERROR_COPY
}

// Matches laneway-api's `SignInBlock`: a block every `FailuresPerStep` failures, capped at `LongestBlock`.
export const signInBlockHint = {
  text: "After 5 incorrect tries, we pause sign-in for up to 15 minutes. Stuck?",
  link: { text: "Reset your password.", href: "/forgot-password" },
} as const

const placeList = new Intl.ListFormat("en", { type: "conjunction" })

export function lastAdminCopy(places: readonly string[]): string {
  return `You're the only admin of ${placeList.format(places)}. Make someone else an admin there first.`
}

export function formatRetryAfter(seconds: number): string {
  if (seconds < 60) {
    return seconds === 1
      ? "1 second"
      : `${seconds} seconds`
  }
  const minutes = Math.ceil(seconds / 60)
  return minutes === 1
    ? "a minute"
    : `${minutes} minutes`
}

export function tooManyRequestsCopy(retryAfterSeconds: number): string {
  return `Try again in about ${formatRetryAfter(retryAfterSeconds)}.`
}

export function tooManyIncorrectPasswordsCopy(retryAfterSeconds: number): string {
  return `Too many incorrect passwords. ${tooManyRequestsCopy(retryAfterSeconds)}`
}

export const accountFreeCopy = {
  signUp: "Sign up",
  usernameCheckUnavailable: "Couldn't check that name right now. We'll check it when you sign up.",
  alreadySignedUp: { text: "Already signed up with this email?", link: "Sign in" },
  resetLinkSent: (email: string) => `If someone signed up with ${email}, we sent it a link to reset the password.`,
} as const
