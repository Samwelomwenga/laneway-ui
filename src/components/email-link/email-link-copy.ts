import type { PasswordField } from "@/lib/auth/link-outcome"

type Action = Readonly<{ label: string, href: string }>

export type Screen = Readonly<{ title: string, description: string }>

export type ActionScreen = Screen & Readonly<{ action: Action }>

export type PageCopy = Readonly<{
  /** Mirrors laneway-api's `AuthToken` lifetimes and `UndoWrongPasswordLimit`. Change them together. */
  lifetime: string
  fields: readonly PasswordField[]
  ready: Screen & Readonly<{ button: string, working: string }>
  done: ActionScreen | "sign-in-and-go-to-boards"
  dead: ActionScreen & Readonly<{ secondary?: Action, resend?: true, afterword?: Readonly<{ text: string, link: Action }> }>
  taken?: ActionScreen
}>

export const SIGN_IN = { label: "Sign in", href: "/sign-in" }

export const BOARDS = { label: "Go to your boards", href: "/" }

export const EMAIL_SETTINGS = { label: "Go to email settings", href: "/settings/email" }

export const MISSING: Screen = {
  title: "Open the link from your email again",
  description: "This page needs the link we emailed you. If you reloaded the page, go back to the email and click the link again.",
}

export const FIELD_COPY: Record<PasswordField, Readonly<{ label: string, hint: string, autoComplete: string, empty: string }>> = {
  recentPassword: {
    label: "A recent password",
    hint: "Your password from before the change, or any you've had since.",
    autoComplete: "current-password",
    empty: "Enter a password you had before the email changed, or since.",
  },
  newPassword: {
    label: "New password",
    hint: "8 to 128 characters. Leave out your username, email, and \"laneway\".",
    autoComplete: "new-password",
    empty: "Enter a new password.",
  },
}
