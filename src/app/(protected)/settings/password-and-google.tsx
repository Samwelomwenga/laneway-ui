"use client"

import type { Profile } from "@/types/api/user"
import type { EndedSessions, GoogleReturn } from "@/types/auth"
import { LockPasswordIcon } from "@hugeicons/core-free-icons"
import { useId, useState } from "react"
import { ConfirmWithGoogleFirst } from "@/app/(protected)/settings/confirm-with-google"
import { LinkGoogleForm, UnlinkGoogleForm } from "@/app/(protected)/settings/google-link-form"
import { GoogleReturnNotice } from "@/app/(protected)/settings/google-return-notice"
import { AddPasswordForm, ChangePasswordForm } from "@/app/(protected)/settings/password-form"
import { GoogleMark } from "@/components/auth/google-button"
import { Notice } from "@/components/auth/notice"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { useGoogleReturn } from "@/hooks/use-google-return"
import { formatDateIn } from "@/lib/dates"
import { focusOnMount } from "@/lib/utils"

const FORMS = {
  changePassword: { row: "password", action: "Change", unseen: " password" },
  addPassword: { row: "password", action: "Add password", unseen: "" },
  linkGoogle: { row: "google", action: "Link", unseen: " Google" },
  unlinkGoogle: { row: "google", action: "Unlink", unseen: " Google" },
} as const

type FormName = keyof typeof FORMS

type RowName = (typeof FORMS)[FormName]["row"]

type View
  = | { state: "untouched", form: "addPassword" | null }
    | { state: "open", form: FormName }
    | { state: "cancelled", form: FormName }
    | { state: "done", title: string, ended: EndedSessions }
    | { state: "changedElsewhere", copy: string }

type Confirmation = "none" | "live" | "ranOut"

/** Must run inside `SignInBlockProvider`. */
export function PasswordAndGoogle({ profile }: Readonly<{ profile: Profile }>) {
  const { visit, googleReturn } = useGoogleReturn()
  return <Rows key={visit} profile={profile} googleReturn={googleReturn} />
}

type RowsProps = Readonly<{ profile: Profile, googleReturn: GoogleReturn }>

function Rows({ profile, googleReturn }: RowsProps) {
  const cameFromConfirming = !profile.hasPassword && (googleReturn.confirmed || googleReturn.error !== null)
  const [view, setView] = useState<View>({
    state: "untouched",
    form: cameFromConfirming ? "addPassword" : null,
  })
  const [confirmation, setConfirmation] = useState<Confirmation>(googleReturn.confirmed ? "live" : "none")
  const openForm = view.state === "open" || view.state === "untouched"
    ? view.form
    : null

  const open = (form: FormName) => setView({ state: "open", form })
  const cancel = (form: FormName) => () => setView({ state: "cancelled", form })
  const finish = (title: string) => (ended: EndedSessions) => setView({ state: "done", title, ended })
  const showChangedElsewhere = (copy: string) => setView({ state: "changedElsewhere", copy })

  return (
    <>
      {view.state === "untouched" && (
        <GoogleReturnNotice googleReturn={googleReturn} purpose={profile.hasPassword ? "link" : "confirm"} />
      )}
      {view.state === "done" && <Done title={view.title} ended={view.ended} />}
      {view.state === "changedElsewhere" && <ChangedElsewhere copy={view.copy} />}
      <Row
        name="password"
        title="Password"
        mark={<Icon icon={LockPasswordIcon} className="shrink-0" />}
        detail={profile.hasPassword
          ? "Changing your password signs out every other device. This one stays signed in."
          : "You don't have one yet."}
        offer={profile.hasPassword ? "changePassword" : "addPassword"}
        view={view}
        onOpen={open}
      >
        {openForm === "changePassword" && <ChangePasswordForm onDone={finish("Your password changed.")} onCancel={cancel("changePassword")} />}
        {openForm === "addPassword" && confirmation === "live" && (
          <AddPasswordForm
            onDone={finish("You have a password now.")}
            onCancel={cancel("addPassword")}
            onChangedElsewhere={showChangedElsewhere}
            onUnconfirmed={() => setConfirmation("ranOut")}
          />
        )}
        {openForm === "addPassword" && confirmation !== "live" && (
          <ConfirmWithGoogleFirst
            why="Google confirms it's you before you add a password."
            ranOut={confirmation === "ranOut"}
            returnTo="Password"
            onCancel={cancel("addPassword")}
            onChangedElsewhere={showChangedElsewhere}
          />
        )}
      </Row>
      <Row
        name="google"
        title="Google"
        mark={<GoogleMark />}
        detail={googleDetail(profile)}
        offer={googleOffer(profile)}
        view={view}
        onOpen={open}
      >
        {openForm === "linkGoogle" && <LinkGoogleForm onCancel={cancel("linkGoogle")} onChangedElsewhere={showChangedElsewhere} />}
        {openForm === "unlinkGoogle" && (
          <UnlinkGoogleForm onDone={finish("Google is unlinked.")} onCancel={cancel("unlinkGoogle")} onChangedElsewhere={showChangedElsewhere} />
        )}
      </Row>
    </>
  )
}

function googleDetail({ hasPassword, googleLinkedAt, googleUnlinkableAt, timeZone }: Profile): string {
  if (googleLinkedAt === null) {
    return "Link Google to sign in without your password. Any Google account works, even one with a different email."
  }
  const linked = `Linked on ${formatDateIn(googleLinkedAt, timeZone)}.`
  if (!hasPassword) {
    return `${linked} Google is your only way in. Add a password before you unlink it.`
  }
  return googleUnlinkableAt === null
    ? linked
    : `${linked} Google is how you'd undo an email change right now. You can unlink it after ${formatDateIn(googleUnlinkableAt, timeZone)}.`
}

function googleOffer({ hasPassword, googleLinkedAt, googleUnlinkableAt }: Profile): FormName | null {
  if (googleLinkedAt === null) {
    return "linkGoogle"
  }
  return hasPassword && googleUnlinkableAt === null
    ? "unlinkGoogle"
    : null
}

type RowProps = Readonly<{
  name: RowName
  title: string
  mark: React.ReactNode
  detail: string
  offer: FormName | null
  view: View
  onOpen: (form: FormName) => void
  children: React.ReactNode
}>

function Row({ name, title, mark, detail, offer, view, onOpen, children }: RowProps) {
  const titleId = useId()
  const shownForm = view.state === "done" || view.state === "changedElsewhere"
    ? null
    : view.form
  const mine = shownForm !== null && FORMS[shownForm].row === name
  const isOpen = mine && view.state !== "cancelled"

  return (
    <section aria-labelledby={titleId} className="max-w-150 border-t py-5">
      <div className="flex items-center gap-4">
        {mark}
        <div className="min-w-0 flex-1">
          <h3 id={titleId} className="text-heading">{title}</h3>
          <p className="mt-1 text-meta text-pretty text-muted-foreground">{detail}</p>
        </div>
        {!isOpen && offer !== null && (
          <Button variant="secondary" ref={mine ? focusOnMount : undefined} onClick={() => onOpen(offer)}>
            <span>
              {FORMS[offer].action}
              <span className="sr-only">{FORMS[offer].unseen}</span>
            </span>
          </Button>
        )}
      </div>
      {isOpen && <div className="mt-5">{children}</div>}
    </section>
  )
}

function Done({ title, ended }: Readonly<{ title: string, ended: EndedSessions }>) {
  return (
    <div ref={focusOnMount} tabIndex={-1} role="status" className="mb-6 max-w-120 rounded-list bg-success/10 p-4 text-body outline-none">
      <p className="font-semibold">{title}</p>
      <SignedOutDevices ended={ended} />
      <p className="mt-2 text-meta text-muted-foreground">We emailed you about it.</p>
    </div>
  )
}

function ChangedElsewhere({ copy }: Readonly<{ copy: string }>) {
  return (
    <div ref={focusOnMount} tabIndex={-1} className="mb-6 max-w-120 outline-none">
      <Notice tone="error">{copy}</Notice>
    </div>
  )
}

function SignedOutDevices({ ended }: Readonly<{ ended: EndedSessions }>) {
  if (!ended.known) {
    return <p className="mt-1">Every other device was signed out.</p>
  }
  if (ended.sessions.length === 0) {
    return <p className="mt-1">No other devices were signed in.</p>
  }
  return (
    <>
      <p className="mt-1">These devices were signed out:</p>
      <ul className="mt-1 list-disc ps-5">
        {ended.sessions.map(session => <li key={session.id}>{session.device}</li>)}
      </ul>
    </>
  )
}
