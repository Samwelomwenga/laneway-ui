import { useQueryClient } from "@tanstack/react-query"
import { ApiError, SessionEndedError } from "@/lib/api/errors"
import { postAuthMessage } from "@/lib/auth/broadcast"
import { endBrowserSession } from "@/lib/auth/browser-state"

export async function ignoringEndedSession(send: () => Promise<void>): Promise<void> {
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

/** Loads a new document, so nothing the user typed stays in a page Next keeps mounted. */
export function useLeaveSession(): (path: "/signed-out" | "/left") => void {
  const queryClient = useQueryClient()
  return (path) => {
    endBrowserSession(null)
    queryClient.clear()
    postAuthMessage({ type: "signed-out", reason: "signed-out" })
    location.replace(path)
  }
}
