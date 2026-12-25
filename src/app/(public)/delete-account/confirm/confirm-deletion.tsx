"use client"

import type { ReactNode } from "react"
import type { DeletionPreview } from "@/types/api/auth"
import type { LinkToken } from "@/types/email-link"
import { useState } from "react"
import { FooterLink } from "@/components/auth/footer-link"
import { Notice } from "@/components/auth/notice"
import { DeletedWorkspaces } from "@/components/deletion/deleted-workspaces"
import { ErasedAndKept } from "@/components/deletion/erased-and-kept"
import { UnderstoodCheckbox } from "@/components/deletion/understood-checkbox"
import { LinkButton } from "@/components/email-link/link-actions"
import { MISSING, NEW_DELETE_LINK, SIGN_IN } from "@/components/email-link/link-copy"
import { LinkForm } from "@/components/email-link/link-form"
import { useLinkForm } from "@/components/email-link/use-link-form"
import { linkTokenKey, useLinkToken } from "@/components/email-link/use-link-token"
import { Button } from "@/components/ui/button"
import { useConfirmDeleteRequest, usePreviewDeleteRequest } from "@/hooks/use-auth"
import { noFieldsSchema } from "@/lib/auth-schemas"
import { lastAdminCopy } from "@/lib/auth/error-copy"
import { refusedPlaces, soleAdminPlaces } from "@/lib/auth/last-admin"
import { formatDateInBrowserZone } from "@/lib/dates"
import { focusOnMount } from "@/lib/utils"

export function ConfirmDeletion() {
  const token = useLinkToken()
  return <OpenLink key={linkTokenKey(token)} token={token} />
}

function OpenLink({ token }: Readonly<{ token: LinkToken }>) {
  const preview = usePreviewDeleteRequest()
  const { phase, formError, onSubmit } = useLinkForm({
    token,
    schema: noFieldsSchema,
    defaultValues: {},
    mutation: preview,
  })

  if (preview.data !== undefined) {
    return <ReviewDeletion token={token} preview={preview.data} />
  }
  switch (phase) {
    case "missing":
      return <Screen title={MISSING.title} description={MISSING.description} />
    case "dead":
      return <DeadLink />
    case "unread":
    case "ready":
    case "working":
    case "done":
      return (
        <Screen title="Delete your account?" description="See what gets deleted first. Nothing happens until you confirm.">
          <div className="mt-section-gap flex flex-col gap-3">
            <LinkForm
              phase={phase}
              formError={formError}
              onSubmit={onSubmit}
              button="See what gets deleted"
              working="Loading"
              lifetime="Delete links work for 1 hour. Only the newest one works."
            />
          </div>
        </Screen>
      )
  }
}

function ReviewDeletion({ token, preview }: Readonly<{ token: LinkToken, preview: DeletionPreview }>) {
  const confirm = useConfirmDeleteRequest()
  const [understood, setUnderstood] = useState(false)
  const { phase, formError, onSubmit } = useLinkForm({
    token,
    schema: noFieldsSchema,
    defaultValues: {},
    mutation: confirm,
  })
  const date = formatDateInBrowserZone(preview.deletionDate)
  const soleAdminOf = [
    ...new Set([
      ...soleAdminPlaces(preview),
      ...refusedPlaces(confirm.error),
    ]),
  ]
  const refused = soleAdminOf.length > 0

  switch (phase) {
    case "done":
      return (
        <Screen
          focusTitle
          title={`Your account will be deleted on ${date}`}
          description="You're signed out everywhere, and we emailed you the date. To keep your account, sign in before then and cancel."
        >
          <div className="mt-section-gap">
            <LinkButton to={SIGN_IN} variant="secondary" />
          </div>
        </Screen>
      )
    case "dead":
      return <DeadLink />
    case "unread":
    case "missing":
    case "ready":
    case "working":
      return (
        <Screen
          focusTitle
          title={`Delete the account for ${preview.email}?`}
          description={`If you confirm, your account will be deleted on ${date}. To keep it, sign in before then and cancel.`}
        >
          {refused && (
            <Notice tone="error" className="mt-section-gap">
              {`${lastAdminCopy(soleAdminOf)} Sign in to do that, then open the link from your email again. It works for 1 hour.`}
            </Notice>
          )}
          <DeletedWorkspaces workspaces={preview.soleMemberWorkspaces} headingLevel={2} />
          <div className="mt-section-gap">
            <ErasedAndKept />
          </div>
          <form noValidate method="post" className="mt-section-gap flex flex-col gap-form-gap" onSubmit={onSubmit}>
            <UnderstoodCheckbox deletionDate={date} checked={understood} onCheckedChange={setUnderstood} />
            {!refused && formError !== undefined && <p role="alert" className="text-meta text-destructive">{formError}</p>}
            <Button type="submit" variant="destructive" className="w-full" disabled={!understood || refused || phase !== "ready"}>
              {phase === "working"
                ? "One moment…"
                : "Delete my account"}
            </Button>
          </form>
          <p className="mt-section-gap text-meta text-muted-foreground">
            <FooterLink href="/">Keep my account</FooterLink>
          </p>
        </Screen>
      )
  }
}

function DeadLink() {
  return (
    <Screen
      focusTitle
      title="This link doesn't work anymore"
      description="It may have expired, been used already, or been replaced by a newer one. Delete links last 1 hour, so ask for a fresh one."
    >
      <div className="mt-section-gap flex flex-wrap gap-3">
        <LinkButton to={NEW_DELETE_LINK} />
        <LinkButton to={SIGN_IN} variant="ghost" />
      </div>
    </Screen>
  )
}

type ScreenProps = Readonly<{
  title: string
  description: string
  focusTitle?: boolean
  children?: ReactNode
}>

function Screen({ title, description, focusTitle = false, children }: ScreenProps) {
  return (
    <>
      <h1
        key={title}
        ref={focusTitle
          ? focusOnMount
          : undefined}
        tabIndex={-1}
        className="text-display text-balance break-words outline-none"
      >
        {title}
      </h1>
      <p className="mt-2 text-body text-pretty text-muted-foreground">{description}</p>
      {children}
    </>
  )
}
