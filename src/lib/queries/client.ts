import type { Mutation } from "@tanstack/react-query"
import { environmentManager, hashKey, MutationCache, QueryCache, QueryClient } from "@tanstack/react-query"
import { toastManager } from "@/components/ui/toast"
import { apiErrorCopy } from "@/hooks/use-api-error"
import { cachedUserId } from "@/hooks/use-profile"
import { ApiError, NetworkError, SessionEndedError } from "@/lib/api/errors"
import { handleSessionEnded, recordLostChange } from "@/lib/auth/session-ended"
import { activityKeys, boardAbilityKeys, workspaceAbilityKeys } from "@/lib/queries/keys"
import { reportError } from "@/lib/telemetry/browser-report"

type Router = { replace: (href: string) => void }

const STALE_TIME_MS = 30_000

let router: Router | null = null

let browserClient: QueryClient | undefined

export function setQueryRouter(next: Router): void {
  router = next
}

function isRetryable(error: Error): boolean {
  return error instanceof NetworkError || (error instanceof ApiError && error.status >= 500)
}

function reportServerFault(error: Error): void {
  if (error instanceof ApiError && error.status >= 500) {
    reportError(error, {
      source: "api",
      status: String(error.status),
      apiTraceId: error.traceId ?? undefined,
    })
  }
}

function shouldToastError(error: Error): boolean {
  return !(error instanceof SessionEndedError) && !(error instanceof ApiError && error.status === 409)
}

type AnyMutation = Mutation<unknown, unknown, unknown, unknown>

function toastId(mutation: AnyMutation): string | undefined {
  const key = mutation.options.mutationKey
  return key === undefined
    ? undefined
    : hashKey(key)
}

function makeQueryClient(): QueryClient {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => {
        reportServerFault(error)
        if (error instanceof SessionEndedError) {
          leaveForSignIn(undefined)
        }
      },
    }),
    mutationCache: new MutationCache({
      onSuccess: (_data, _variables, _context, mutation) => {
        void client.invalidateQueries({ queryKey: activityKeys.root })
        const title = mutation.meta?.successToast
        if (title !== undefined) {
          toastManager.add({
            id: toastId(mutation),
            title,
          })
        }
      },
      onError: (error, variables, _context, mutation) => {
        reportServerFault(error)
        const meta = mutation.meta
        if (error instanceof ApiError && error.status === 403) {
          void client.invalidateQueries({ queryKey: boardAbilityKeys.root })
          void client.invalidateQueries({ queryKey: workspaceAbilityKeys.root })
        }
        if (error instanceof SessionEndedError && meta?.endsSession !== true) {
          leaveForSignIn(meta?.lostChange?.(variables as never))
        }
        if (meta?.errorToast === true && shouldToastError(error)) {
          toastManager.add({
            id: toastId(mutation),
            title: apiErrorCopy(error),
            type: "error",
          })
        }
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME_MS,
        retry: (failures, error) => failures < 1 && isRetryable(error),
      },
      mutations: { retry: 0 },
    },
  })

  function leaveForSignIn(description: string | undefined): void {
    handleSessionEnded(cachedUserId(client), (signIn) => {
      if (router === null) {
        location.assign(signIn)
      }
      else {
        router.replace(signIn)
      }
      client.clear()
    })
    if (description !== undefined) {
      recordLostChange(description)
    }
  }

  return client
}

/** A new client per server render. One for the whole tab in the browser, so `clear()` reaches every reader. */
export function getQueryClient(): QueryClient {
  if (environmentManager.isServer()) {
    return makeQueryClient()
  }
  browserClient ??= makeQueryClient()
  return browserClient
}
