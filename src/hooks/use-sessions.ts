import type { Session } from "@/lib/sessions"
import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { ApiError, SessionEndedError } from "@/lib/api/errors"
import { endSession, listSessions, signOutEverywhere } from "@/lib/api/sessions"
import { forgetKick, postAuthMessage } from "@/lib/auth/broadcast"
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

async function ignoringEndedSession(send: () => Promise<void>): Promise<void> {
  try {
    await send()
  }
  catch (error) {
    if (error instanceof SessionEndedError || (error instanceof ApiError && error.status === 401)) {
      return
    }
    throw error
  }
}

function useLeaveThisSession(send: () => Promise<void>) {
  const router = useRouter()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => ignoringEndedSession(send),
    meta: { endsSession: true },
    onSuccess: () => {
      forgetKick()
      queryClient.clear()
      postAuthMessage({ type: "signed-out", reason: "signed-out" })
      router.replace("/signed-out")
    },
  })
}

export function useEndThisSession(sessionId: string) {
  return useLeaveThisSession(async () => endSession(sessionId))
}

export function useSignOutEverywhere() {
  return useLeaveThisSession(signOutEverywhere)
}
