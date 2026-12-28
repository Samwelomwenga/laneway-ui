"use client"

import type { GoogleConfirmation } from "@/hooks/use-google-confirmation"
import type { Profile } from "@/types/api/user"
import { useQuery } from "@tanstack/react-query"
import { Suspense } from "react"
import { DownloadData, useDownloadDisclosure } from "@/app/(protected)/settings/download-data"
import { EmailSettings } from "@/app/(protected)/settings/email-settings"
import { LeaveForm } from "@/app/(protected)/settings/leave-form"
import { PasswordAndGoogle } from "@/app/(protected)/settings/password-and-google"
import { ProfileDetails } from "@/app/(protected)/settings/profile-details"
import { SessionsList } from "@/app/(protected)/settings/sessions-list"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { DeletedWorkspaces } from "@/components/deletion/deleted-workspaces"
import { ThemeRadioGroup } from "@/components/theme-choices"
import { Button } from "@/components/ui/button"
import { useDeletionPreview } from "@/hooks/use-auth"
import { useDataExportStatus } from "@/hooks/use-data-export"
import { useGoogleConfirmation } from "@/hooks/use-google-confirmation"
import { profileQueries, useTimeZone } from "@/hooks/use-profile"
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
  if (profile.data !== undefined) {
    return children(profile.data)
  }
  return profile.isError
    ? <ApiErrorNotice state={profile.error} onRetry={() => void profile.refetch()} />
    : <p role="status" className="text-body text-muted-foreground">Loading…</p>
}

export function ProfilePane() {
  return (
    <>
      <PaneHeading title="Profile" description="Your name, your username, and the email you sign in with." />
      <WithProfile>
        {profile => <ProfileDetails profile={profile} />}
      </WithProfile>
      <Suspense>
        <YourData />
      </Suspense>
    </>
  )
}

function DownloadDataFirst({ confirmation }: Readonly<{ confirmation: GoogleConfirmation }>) {
  const download = useDownloadDisclosure(confirmation)
  return (
    <div className="mt-section-gap">
      {download.open
        ? <DownloadData confirmation={confirmation} onClose={download.close} />
        : <Button variant="secondary" ref={download.returnFocusRef} onClick={download.show}>Download your data first</Button>}
    </div>
  )
}

function YourData() {
  const status = useDataExportStatus()
  const timeZone = useTimeZone()
  const confirmation = useGoogleConfirmation("Profile", "export")
  const download = useDownloadDisclosure(confirmation)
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
          <DownloadData confirmation={confirmation} onClose={download.close} />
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

function howEmailIsUsed({ email, hasPassword }: Profile): string {
  return hasPassword
    ? `You sign in with ${email}.`
    : `You sign in with Google, and we email you at ${email}.`
}

export function EmailPane() {
  return (
    <WithProfile>
      {profile => (
        <>
          <PaneHeading
            title="Email"
            description={`${howEmailIsUsed(profile)} A new address only takes over once you open the link we send it.`}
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

export function PasswordAndGooglePane() {
  return (
    <>
      <PaneHeading title="Password and Google" description="The ways you can sign in. With both set up, either one works." />
      <WithProfile>
        {profile => <PasswordAndGoogle profile={profile} />}
      </WithProfile>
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

export function LeaveSettingsPane() {
  const leaveConfirmation = useGoogleConfirmation("Leave", "leave")
  const exportConfirmation = useGoogleConfirmation("Leave", "export")
  return <LeavePane confirmation={leaveConfirmation} beforeForm={<DownloadDataFirst confirmation={exportConfirmation} />} />
}

type LeavePaneProps = Readonly<{
  confirmation: GoogleConfirmation
  beforeForm?: React.ReactNode
}>

export function LeavePane({ confirmation, beforeForm }: LeavePaneProps) {
  return (
    <WithProfile>
      {profile => <LeaveDetails timeZone={profile.timeZone} confirmation={confirmation} beforeForm={beforeForm} />}
    </WithProfile>
  )
}

function LeaveDetails({ timeZone, confirmation, beforeForm }: LeavePaneProps & Readonly<Pick<Profile, "timeZone">>) {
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
      <LeaveForm deletionDate={date} soleAdminOf={soleAdminPlaces(preview.data)} confirmation={confirmation} />
    </>
  )
}
