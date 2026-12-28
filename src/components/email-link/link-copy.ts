import type { LinkTarget } from "@/types/email-link"

export const SIGN_IN: LinkTarget = { label: "Sign in", href: "/sign-in" }

export const BOARDS: LinkTarget = { label: "Go to your boards", href: "/" }

export const EMAIL_SETTINGS: LinkTarget = { label: "Go to email settings", href: "/settings/email" }

export const NEW_DELETE_LINK: LinkTarget = { label: "Get a new link", href: "/delete-account" }

export const FORGOT_PASSWORD: LinkTarget = { label: "Reset your password", href: "/forgot-password" }

export const MISSING = {
  title: "Open the link from your email again",
  description: "This page needs the link we emailed you. If you reloaded the page, go back to the email and click the link again.",
}

export const UNDO_TITLE = "Didn't change your email?"

export const NEW_PASSWORD = {
  label: "New password",
  hint: "8 to 128 characters. Leave out your username, email, and \"laneway\".",
  autoComplete: "new-password",
}

export const RECENT_PASSWORD = {
  label: "A recent password",
  hint: "Your password from before the change, or any you've had since.",
  autoComplete: "current-password",
}
