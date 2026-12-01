"use client"

import type { Session } from "@/types/api/auth"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { apiErrorCopy } from "@/hooks/use-api-error"
import { sessionQueries, useEndSession, useEndThisSession, useSignOutEverywhere } from "@/hooks/use-sessions"
import { formatDateIn, formatDateTimeIn } from "@/lib/dates"
import { describeUserAgent } from "@/lib/user-agent"

type SessionsListProps = Readonly<{ timeZone: string }>

export function SessionsList({ timeZone }: SessionsListProps) {
  const sessions = useQuery(sessionQueries.list())

  if (sessions.isPending) {
    return <p role="status" className="text-body text-muted-foreground">Loading your sessions…</p>
  }
  if (sessions.isError) {
    return <ApiErrorNotice state={sessions.error} onRetry={() => void sessions.refetch()} />
  }

  const current = sessions.data.find(session => session.current)
  const others = sessions.data.filter(session => !session.current)

  return <SessionsLoaded current={current} others={others} timeZone={timeZone} />
}

type SessionsLoadedProps = Readonly<{
  current: Session | undefined
  others: readonly Session[]
  timeZone: string
}>

function SessionsLoaded({ current, others, timeZone }: SessionsLoadedProps) {
  const endThisSession = useEndThisSession(current?.id ?? "")
  const signOutEverywhere = useSignOutEverywhere()
  const leaving = [endThisSession, signOutEverywhere].some(mutation => mutation.isPending || mutation.isSuccess)

  return (
    <>
      {current !== undefined && (
        <ThisDevice
          session={current}
          timeZone={timeZone}
          disabled={leaving}
          busy={!endThisSession.isIdle && !endThisSession.isError}
          error={endThisSession.error}
          onSignOut={() => endThisSession.mutate()}
        />
      )}
      <OtherDevices sessions={others} timeZone={timeZone} />
      <SignOutEverywhere
        disabled={leaving}
        busy={!signOutEverywhere.isIdle && !signOutEverywhere.isError}
        error={signOutEverywhere.error}
        onConfirm={() => signOutEverywhere.mutate()}
      />
    </>
  )
}

type ActionState = { disabled: boolean, busy: boolean, error: Error | null }

type ThisDeviceProps = Readonly<ActionState & {
  session: Session
  timeZone: string
  onSignOut: () => void
}>

function ThisDevice({ session, timeZone, disabled, busy, error, onSignOut }: ThisDeviceProps) {
  return (
    <section aria-label="This device" className="mt-section-gap mb-6 rounded-list bg-list p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-meta text-muted-foreground">This device</p>
          <p className="text-card-title">{describeUserAgent(session.userAgent)}</p>
          <p className="text-meta text-muted-foreground">
            {`Signed in ${formatDateIn(session.createdAt, timeZone)} · Ends ${formatDateIn(session.expiresAt, timeZone)}`}
          </p>
        </div>
        <Button variant="secondary" disabled={disabled} onClick={onSignOut}>
          {busy
            ? "Signing out…"
            : "Sign out"}
        </Button>
      </div>
      {error && <p role="alert" className="mt-3 text-body text-destructive">{apiErrorCopy(error)}</p>}
    </section>
  )
}

type OtherDevicesProps = Readonly<{
  sessions: readonly Session[]
  timeZone: string
}>

function OtherDevices({ sessions, timeZone }: OtherDevicesProps) {
  const ending = useEndSession()

  return (
    <section aria-labelledby="other-devices">
      <h3 id="other-devices" className="mb-2 text-heading">
        Other devices
        {" "}
        <span className="text-muted-foreground">{sessions.length}</span>
      </h3>
      <ApiErrorNotice state={ending.error} className="mb-4" />
      {sessions.length === 0
        ? <p className="text-body text-muted-foreground">No other devices are signed in.</p>
        : (
            <Table>
              <TableHeader className="max-sm:sr-only">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-0 text-meta font-normal text-muted-foreground">Device</TableHead>
                  <TableHead className="text-meta font-normal text-muted-foreground">Last active</TableHead>
                  <TableHead className="text-meta font-normal text-muted-foreground">Signed in</TableHead>
                  <TableHead><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessions.map((session) => {
                  const busy = ending.isPending && ending.variables.id === session.id
                  return (
                    <TableRow key={session.id} className="hover:bg-transparent max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:gap-x-3 max-sm:py-2">
                      <TableCell className="px-0 text-card-title whitespace-normal max-sm:w-full max-sm:py-0">{describeUserAgent(session.userAgent)}</TableCell>
                      <TableCell className="text-muted-foreground max-sm:p-0 max-sm:text-meta">{formatDateTimeIn(session.lastUsedAt, timeZone)}</TableCell>
                      <TableCell className="text-muted-foreground max-sm:p-0 max-sm:text-meta">{formatDateIn(session.createdAt, timeZone)}</TableCell>
                      <TableCell className="pe-0 text-end max-sm:ms-auto max-sm:p-0">
                        <Button variant="ghost" disabled={busy} onClick={() => ending.mutate(session)}>
                          {busy
                            ? "Ending…"
                            : "End session"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
    </section>
  )
}

type SignOutEverywhereProps = Readonly<ActionState & { onConfirm: () => void }>

function SignOutEverywhere({ disabled, busy, error, onConfirm }: SignOutEverywhereProps) {
  const [open, setOpen] = useState(false)

  return (
    <div className="mt-8 border-t border-border pt-6">
      <Button variant="secondary" disabled={disabled} onClick={() => setOpen(true)}>Sign out everywhere</Button>
      <p className="mt-2 text-meta text-muted-foreground">Ends every session, this one too.</p>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!disabled) {
            setOpen(next)
          }
        }}
      >
        <DialogContent closeClassName={disabled ? "invisible" : undefined}>
          <DialogTitle>Sign out everywhere?</DialogTitle>
          <DialogDescription className="mt-2 text-body">
            Every session ends, this one too. Use this if you think someone else is signed in as you. Changing your password does the same and keeps you signed in here.
          </DialogDescription>
          {error && (
            <p role="alert" className="mt-4 text-body text-destructive">
              {apiErrorCopy(error)}
            </p>
          )}
          <div className="mt-7 flex justify-end gap-2">
            <Button variant="ghost" disabled={disabled} onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="destructive" disabled={disabled} onClick={onConfirm}>
              {busy
                ? "Signing out…"
                : "Sign out everywhere"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
