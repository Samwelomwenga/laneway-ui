import type { PasswordField } from "@/lib/auth/link-outcome"

export type LinkPage = "verify" | "reset" | "confirm" | "undo"

type Action = Readonly<{ label: string, href: string }>

export type Screen = Readonly<{ title: string, description: string }>

export type ActionScreen = Screen & Readonly<{ action: Action }>

export type PageCopy = Readonly<{
  lifetime: string
  fields: readonly PasswordField[]
  ready: Screen & Readonly<{ button: string, working: string }>
  done?: ActionScreen
  dead: ActionScreen & Readonly<{ secondary?: Action, resend?: true, afterword?: Readonly<{ text: string, link: Action }> }>
  taken?: ActionScreen
}>

const SIGN_IN = { label: "Sign in", href: "/sign-in" }
const BOARDS = { label: "Go to your boards", href: "/" }
const EMAIL_SETTINGS = { label: "Go to email settings", href: "/settings/email" }

// Each lifetime and the 5-try limit mirror laneway-api's `AuthToken` lifetimes and
// `UndoWrongPasswordLimit`. Change them together.
export const COPY: Record<LinkPage, PageCopy> = {
  verify: {
    lifetime: "Verification links work for 24 hours. Only the newest one works.",
    fields: [],
    ready: {
      title: "One press and you're in",
      description: "Verify your email to finish signing up. This signs you in on this device.",
      button: "Verify my email",
      working: "Verifying",
    },
    dead: {
      title: "This link doesn't work anymore",
      description: "It may have expired, been used already, or been replaced by a newer one. If you already verified, sign in. If not, we can send a fresh link.",
      action: SIGN_IN,
      resend: true,
    },
  },
  reset: {
    lifetime: "Reset links work for 1 hour. Only the newest one works.",
    fields: ["newPassword"],
    ready: {
      title: "Pick a new password",
      description: "Once it's set, we sign you out everywhere, this device included. Then you sign in with the new one.",
      button: "Set new password",
      working: "Setting password",
    },
    done: {
      title: "New password set",
      description: "We signed you out everywhere. Sign in with your new password.",
      action: SIGN_IN,
    },
    dead: {
      title: "This reset link doesn't work anymore",
      description: "It may have expired, been used already, or been replaced by a newer one. Reset links last 1 hour, so ask for a fresh one.",
      action: { label: "Get a new link", href: "/forgot-password" },
      secondary: SIGN_IN,
    },
  },
  confirm: {
    lifetime: "Email change links work for 24 hours.",
    fields: [],
    ready: {
      title: "Switch to your new email",
      description: "Confirm this address and you'll sign in with it from now on. Your old address gets a link to undo the change for 7 days.",
      button: "Confirm new email",
      working: "Confirming",
    },
    done: {
      title: "Email changed",
      description: "Sign in with your new email from now on. We sent your old address a link to undo this, good for 7 days.",
      action: BOARDS,
    },
    dead: {
      title: "This link doesn't work anymore",
      description: "It may have expired, been used already, or been cancelled by a password reset. Your email hasn't changed. Ask for the change again from your email settings.",
      action: EMAIL_SETTINGS,
    },
    taken: {
      title: "That email belongs to someone else now",
      description: "Someone else verified this address before you confirmed it, so your email stays the same.",
      action: EMAIL_SETTINGS,
    },
  },
  undo: {
    lifetime: "Undo links work for 7 days. After 5 incorrect passwords this link stops working.",
    fields: ["recentPassword", "newPassword"],
    ready: {
      title: "Didn't change your email?",
      description: "Take your sign-in back. We put this address back, set a new password, and sign everyone out.",
      button: "Undo the change",
      working: "Undoing",
    },
    done: {
      title: "Your email is back",
      description: "We set your new password and signed everyone out. Sign in with this email and the new password.",
      action: SIGN_IN,
    },
    dead: {
      title: "This undo link doesn't work anymore",
      description: "It may be more than 7 days old, already used, or locked after 5 incorrect passwords.",
      action: SIGN_IN,
      secondary: { label: "Reset your password", href: "/forgot-password" },
      afterword: {
        text: "Still signed in on another device?",
        link: { label: "Change your email back in Settings.", href: "/settings/email" },
      },
    },
    taken: {
      title: "Your old email belongs to someone else now",
      description: "Someone else verified that address since the change, so we can't put it back.",
      action: SIGN_IN,
    },
  },
}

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
