"use client"

import type { Profile } from "@/types/api/user"
import { useQuery } from "@tanstack/react-query"
import { DownloadData, useDownloadDisclosure } from "@/app/(protected)/settings/download-data"
import { EmailSettings } from "@/app/(protected)/settings/email-settings"
import { LeaveForm } from "@/app/(protected)/settings/leave-form"
import { PasswordForm } from "@/app/(protected)/settings/password-form"
import { SessionsList } from "@/app/(protected)/settings/sessions-list"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { DeletedWorkspaces } from "@/components/deletion/deleted-workspaces"
import { ThemeRadioGroup } from "@/components/theme-choices"
import { Button } from "@/components/ui/button"
import { useDeletionPreview } from "@/hooks/use-auth"
import { useDataExportStatus } from "@/hooks/use-data-export"
import { profileQueries, useTimeZone } from "@/hooks/use-profile"
import { fullName } from "@/lib/api/profile"
import { soleAdminPlaces } from "@/lib/auth/last-admin"
import { formatDateIn, formatDateTimeIn } from "@/lib/dates"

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
      <YourData />
    </>
  )
}

export function DownloadDataFirst() {
  const download = useDownloadDisclosure()
  return (
    <div className="mt-section-gap">
      {download.open
        ? <DownloadData onClose={download.close} />
        : <Button variant="secondary" ref={download.returnFocusRef} onClick={download.show}>Download your data first</Button>}
    </div>
  )
}

function YourData() {
  const status = useDataExportStatus()
  const timeZone = useTimeZone()
  const download = useDownloadDisclosure()
  const lastCompletedAt = status.data?.lastCompletedAt ?? null
  return (
    <section aria-labelledby="your-data" className="mt-section-gap max-w-150 border-t pt-section-gap">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="your-data" className="text-heading">Your data</h3>
          {status.isSuccess && (
            <p className="mt-1 text-body text-muted-foreground">
              {lastCompletedAt === null
                ? "A zip of everything Laneway holds about you."
                : `Last downloaded ${formatDateTimeIn(lastCompletedAt, timeZone)}.`}
            </p>
          )}
        </div>
        {!download.open && <Button variant="secondary" ref={download.returnFocusRef} onClick={download.show}>Download…</Button>}
      </div>
      {download.open && (
        <div className="mt-section-gap">
          <DownloadData onClose={download.close} />
        </div>
      )}
    </section>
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
  "Every device you're signed in on gets signed out now.",
  "Until that date, other members see you marked as pending deletion.",
  "On that date we erase your personal data.",
  "Cards and comments you added to shared boards stay, shown as \"Deleted user\".",
]

export function LeavePane({ beforeForm }: Readonly<{ beforeForm?: React.ReactNode }>) {
  return (
    <WithProfile>
      {profile => <LeaveDetails timeZone={profile.timeZone} beforeForm={beforeForm} />}
    </WithProfile>
  )
}

function LeaveDetails({ timeZone, beforeForm }: Readonly<Pick<Profile, "timeZone"> & { beforeForm: React.ReactNode }>) {
  const preview = useDeletionPreview()
  if (preview.data === undefined) {
    return preview.isError
      ? <ApiErrorNotice state={preview.error} onRetry={() => void preview.refetch()} />
      : <p role="status" className="text-body text-muted-foreground">Loading…</p>
  }
  const date = formatDateIn(preview.data.deletionDate, timeZone)
  return (
    <>
      <PaneHeading title="Leave Laneway" description={`If you leave, your account will be deleted on ${date}. To keep it, sign in before then and cancel.`} />
      <ul className="flex max-w-[68ch] list-disc flex-col gap-1 ps-5 text-body">
        {LEAVING_MEANS.map(line => <li key={line}>{line}</li>)}
      </ul>
      <DeletedWorkspaces workspaces={preview.data.soleMemberWorkspaces} headingLevel={3} />
      {beforeForm}
      <LeaveForm deletionDate={date} soleAdminOf={soleAdminPlaces(preview.data)} />
    </>
  )
}
