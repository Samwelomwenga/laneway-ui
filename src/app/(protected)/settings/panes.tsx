"use client"

import type { Profile } from "@/lib/api/profile"
import { useQuery } from "@tanstack/react-query"
import { EmailSettings } from "@/app/(protected)/settings/email-settings"
import { LeaveForm } from "@/app/(protected)/settings/leave-form"
import { PasswordForm } from "@/app/(protected)/settings/password-form"
import { SessionsList } from "@/app/(protected)/settings/sessions-list"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { ThemeRadioGroup } from "@/components/theme-choices"
import { profileQueries } from "@/hooks/use-profile"
import { fullName } from "@/lib/api/profile"
import { formatDateTimeIn } from "@/lib/dates"

function PaneHeading({ title, description }: Readonly<{ title: string, description: string }>) {
  return (
    <div className="mb-6">
      <h2 className="text-title">{title}</h2>
      <p className="mt-1 max-w-[68ch] text-body text-muted-foreground">{description}</p>
    </div>
  )
}

function WithProfile({ children }: Readonly<{ children: (profile: Profile) => React.JSX.Element }>) {
  const profile = useQuery(profileQueries.me())
  if (profile.isPending) {
    return <p role="status" className="text-body text-muted-foreground">Loading…</p>
  }
  if (profile.isError) {
    return <ApiErrorNotice state={profile.error} onRetry={() => void profile.refetch()} />
  }
  return children(profile.data)
}

export function ProfilePane() {
  return (
    <>
      <PaneHeading title="Profile" description="Your name, your username, and the email you sign in with." />
      <WithProfile>
        {profile => (
          <dl className="flex flex-col gap-form-gap">
            {[
              {
                term: "Name",
                detail: fullName(profile),
              },
              { term: "Username", detail: profile.username },
              { term: "Email", detail: profile.email },
            ].map(row => (
              <div key={row.term}>
                <dt className="text-meta text-muted-foreground">{row.term}</dt>
                <dd className="text-body break-words">{row.detail}</dd>
              </div>
            ))}
          </dl>
        )}
      </WithProfile>
    </>
  )
}

export function AppearancePane() {
  return (
    <>
      <PaneHeading title="Appearance" description="How Laneway looks on this device." />
      <ThemeRadioGroup />
    </>
  )
}

export function EmailPane() {
  return (
    <WithProfile>
      {profile => (
        <>
          <PaneHeading
            title="Email"
            description={`You sign in with ${profile.email}. A new address only takes over once you open the link we send it.`}
          />
          <EmailSettings email={profile.email} pending={pendingChange(profile)} />
        </>
      )}
    </WithProfile>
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

export function PasswordPane() {
  return (
    <>
      <PaneHeading title="Password" description="Changing your password signs out every other device. This one stays signed in." />
      <PasswordForm />
    </>
  )
}

export function SessionsPane() {
  return (
    <>
      <PaneHeading title="Sessions" description="Every device signed in as you. A session ends on its own 30 days after sign-in." />
      <WithProfile>
        {profile => <SessionsList timeZone={profile.timeZone} />}
      </WithProfile>
    </>
  )
}

const LEAVING_MEANS = [
  "You leave every workspace and board you're in.",
  "Your accounts get deleted too.",
  "Every device you're signed in on gets signed out.",
  "Cards, comments, and activity you made stay, under your name.",
]

export function LeavePane() {
  return (
    <>
      <PaneHeading title="Leave Laneway" description="Leaving deletes you from Laneway for good. Nobody can undo it." />
      <ul className="flex max-w-[68ch] list-disc flex-col gap-1 ps-5 text-body">
        {LEAVING_MEANS.map(line => <li key={line}>{line}</li>)}
      </ul>
      <WithProfile>
        {() => <LeaveForm />}
      </WithProfile>
    </>
  )
}
