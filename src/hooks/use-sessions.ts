import type { Session } from "@/types/api/auth"
import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query"
import { ignoringEndedSession, useLeaveSession } from "@/hooks/use-leave-session"
import { endSession, listSessions, signOutEverywhere } from "@/lib/api/sessions"
import { sessionKeys } from "@/lib/queries/keys"
import { describeUserAgent } from "@/lib/user-agent"

export const sessionQueries = {
  list: () => queryOptions({
    queryKey: sessionKeys.lists(),
    queryFn: async ({ signal }) => listSessions(signal),
  }),
}

export function useEndSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (session: Session) => endSession(session.id),
    meta: {
      lostChange: (session: Session) => `End the session on ${describeUserAgent(session.userAgent)}`,
    },
    onSuccess: (_, session) => {
      queryClient.setQueryData(sessionKeys.lists(), (list: Session[] | undefined) => list?.filter(other => other.id !== session.id))
      void queryClient.invalidateQueries({
        queryKey: sessionKeys.lists(),
      })
    },
  })
}

function useLeaveThisSession(send: () => Promise<void>) {
  const leave = useLeaveSession()
  return useMutation({
    mutationFn: async () => ignoringEndedSession(send),
    meta: { endsSession: true },
    onSuccess: () => leave("/signed-out"),
  })
}

export function useEndThisSession(sessionId: string) {
  return useLeaveThisSession(async () => endSession(sessionId))
}

export function useSignOutEverywhere() {
  return useLeaveThisSession(signOutEverywhere)
}
