import type { Profile } from "@/lib/auth/session"
import { EmailSettings } from "@/app/(protected)/settings/email-settings"
import { LeaveForm } from "@/app/(protected)/settings/leave-form"
import { PasswordForm } from "@/app/(protected)/settings/password-form"
import { SessionsList } from "@/app/(protected)/settings/sessions-list"
import { ThemeRadioGroup } from "@/components/theme-choices"
import { fullName, requireSession } from "@/lib/auth/session"
import { formatDateTimeIn } from "@/lib/dates"

type PaneProps = Readonly<{ path: string }>

function PaneHeading({ title, description }: Readonly<{ title: string, description: string }>) {
  return (
    <div className="mb-6">
      <h2 className="text-title">{title}</h2>
      <p className="mt-1 max-w-[68ch] text-body text-muted-foreground">{description}</p>
    </div>
  )
}

export async function ProfilePane({ path }: PaneProps) {
  const profile = await requireSession(path)
  const rows = [
    {
      term: "Name",
      detail: fullName(profile),
    },
    { term: "Username", detail: profile.username },
    { term: "Email", detail: profile.email },
  ]

  return (
    <>
      <PaneHeading title="Profile" description="Your name, your username, and the email you sign in with." />
      <dl className="flex flex-col gap-form-gap">
        {rows.map(row => (
          <div key={row.term}>
            <dt className="text-meta text-muted-foreground">{row.term}</dt>
            <dd className="text-body break-words">{row.detail}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}

export async function AppearancePane({ path }: PaneProps) {
  await requireSession(path)
  return (
    <>
      <PaneHeading title="Appearance" description="How Laneway looks on this device." />
      <ThemeRadioGroup />
    </>
  )
}

export async function EmailPane({ path }: PaneProps) {
  const profile = await requireSession(path)
  return (
    <>
      <PaneHeading
        title="Email"
        description={`You sign in with ${profile.email}. A new address only takes over once you open the link we send it.`}
      />
      <EmailSettings returnTo={path} email={profile.email} pending={pendingChange(profile)} />
    </>
  )
}

function pendingChange({ pendingEmail, pendingEmailExpiresAt, timeZone }: Profile) {
  if (pendingEmail === null || pendingEmailExpiresAt === null) {
    return null
  }
  return {
    address: pendingEmail,
    expiresAt: formatDateTimeIn(pendingEmailExpiresAt, timeZone),
  }
}

export async function PasswordPane({ path }: PaneProps) {
  await requireSession(path)
  return (
    <>
      <PaneHeading title="Password" description="Changing your password signs out every other device. This one stays signed in." />
      <PasswordForm returnTo={path} />
    </>
  )
}

export async function SessionsPane({ path }: PaneProps) {
  const profile = await requireSession(path)
  return (
    <>
      <PaneHeading title="Sessions" description="Every device signed in as you. A session ends on its own 30 days after sign-in." />
      <SessionsList returnTo={path} timeZone={profile.timeZone} />
    </>
  )
}

const LEAVING_MEANS = [
  "You leave every workspace and board you're in.",
  "Your accounts get deleted too.",
  "Every device you're signed in on gets signed out.",
  "Cards, comments, and activity you made stay, under your name.",
]

export async function LeavePane({ path }: PaneProps) {
  await requireSession(path)
  return (
    <>
      <PaneHeading title="Leave Laneway" description="Leaving deletes you from Laneway for good. Nobody can undo it." />
      <ul className="flex max-w-[68ch] list-disc flex-col gap-1 ps-5 text-body">
        {LEAVING_MEANS.map(line => <li key={line}>{line}</li>)}
      </ul>
      <LeaveForm returnTo={path} />
    </>
  )
}
