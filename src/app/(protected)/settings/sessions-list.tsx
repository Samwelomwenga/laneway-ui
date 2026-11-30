"use client"

import type { SessionsResult } from "@/app/(protected)/settings/actions"
import type { Session } from "@/lib/sessions"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { endSession, signOutEverywhere } from "@/app/(protected)/settings/actions"
import { Notice } from "@/components/auth/notice"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { postAuthMessage } from "@/lib/auth/broadcast"
import { FALLBACK_ERROR_COPY } from "@/lib/auth/error-copy"
import { recordLostChanges } from "@/lib/auth/lost-changes"
import { readData } from "@/lib/data/read-data"
import { formatDateIn, formatDateTimeIn } from "@/lib/dates"
import { describeUserAgent } from "@/lib/user-agent"

const SESSIONS_KEY = ["sessions"]

type SessionsListProps = Readonly<{ returnTo: string, timeZone: string }>

type Ending = "thisDevice" | "everywhere"

function useEndThisSession() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [last, setLast] = useState<{ ending: Ending, failed: boolean } | null>(null)

  function run(ending: Ending, send: () => Promise<SessionsResult>) {
    setLast({ ending, failed: false })
    startTransition(async () => {
      const result = await send().catch(() => ({ ok: false, reason: "failed" } as const))
      if (result.ok) {
        postAuthMessage({ type: "signed-out", reason: "signed-out" })
        startTransition(() => router.replace("/signed-out"))
        return
      }
      if (result.reason === "notAuthenticated") {
        recordLostChanges([], result.returnTo, router)
        return
      }
      setLast({ ending, failed: true })
    })
  }

  return {
    run,
    pending,
    busy: (ending: Ending) => pending && last?.ending === ending,
    failed: (ending: Ending) => last?.ending === ending && last.failed,
  }
}

export function SessionsList({ returnTo, timeZone }: SessionsListProps) {
  const sessions = useQuery({
    queryKey: SESSIONS_KEY,
    queryFn: async () => readData<Session[]>("/data/sessions"),
  })
  const endThisSession = useEndThisSession()

  if (sessions.isPending) {
    return <p role="status" className="text-body text-muted-foreground">Loading your sessions…</p>
  }
  if (sessions.isError) {
    return (
      <Notice tone="error" className="max-w-120">
        Couldn't load your sessions.
        {" "}
        <Button variant="link" size="inline" onClick={() => void sessions.refetch()}>Try again</Button>
      </Notice>
    )
  }

  const current = sessions.data.find(session => session.current)
  const others = sessions.data.filter(session => !session.current)

  return (
    <>
      {current !== undefined && (
        <ThisDevice
          session={current}
          timeZone={timeZone}
          disabled={endThisSession.pending}
          busy={endThisSession.busy("thisDevice")}
          failed={endThisSession.failed("thisDevice")}
          onSignOut={() => endThisSession.run("thisDevice", async () => endSession(current.id, returnTo))}
        />
      )}
      <OtherDevices sessions={others} returnTo={returnTo} timeZone={timeZone} />
      <SignOutEverywhere
        disabled={endThisSession.pending}
        busy={endThisSession.busy("everywhere")}
        failed={endThisSession.failed("everywhere")}
        onConfirm={() => endThisSession.run("everywhere", async () => signOutEverywhere(returnTo))}
      />
    </>
  )
}

type ActionState = { disabled: boolean, busy: boolean, failed: boolean }

type ThisDeviceProps = Readonly<ActionState & {
  session: Session
  timeZone: string
  onSignOut: () => void
}>

function ThisDevice({ session, timeZone, disabled, busy, failed, onSignOut }: ThisDeviceProps) {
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
      {failed && <p role="alert" className="mt-3 text-body text-destructive">{FALLBACK_ERROR_COPY}</p>}
    </section>
  )
}

type OtherDevicesProps = Readonly<{
  sessions: readonly Session[]
  returnTo: string
  timeZone: string
}>

function OtherDevices({ sessions, returnTo, timeZone }: OtherDevicesProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const ending = useMutation({
    mutationFn: async (session: Session) => endSession(session.id, returnTo),
    onSuccess: (result, session) => {
      if (result.ok) {
        queryClient.setQueryData<Session[]>(SESSIONS_KEY, list => list?.filter(other => other.id !== session.id))
        void queryClient.invalidateQueries({ queryKey: SESSIONS_KEY })
        return
      }
      if (result.reason === "notAuthenticated") {
        recordLostChanges([`End the session on ${describeUserAgent(session.userAgent)}`], result.returnTo, router)
      }
    },
  })
  const failed = ending.isError || (ending.data?.ok === false && ending.data.reason === "failed")

  return (
    <section aria-labelledby="other-devices">
      <h3 id="other-devices" className="mb-2 text-heading">
        Other devices
        {" "}
        <span className="text-muted-foreground">{sessions.length}</span>
      </h3>
      {failed && <Notice tone="error" className="mb-4 max-w-120">{FALLBACK_ERROR_COPY}</Notice>}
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

function SignOutEverywhere({ disabled, busy, failed, onConfirm }: SignOutEverywhereProps) {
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
          {failed && (
            <p role="alert" className="mt-4 text-body text-destructive">
              {FALLBACK_ERROR_COPY}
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
