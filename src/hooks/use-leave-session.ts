import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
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

export function useLeaveSession(): (path: "/signed-out" | "/left") => void {
  const router = useRouter()
  const queryClient = useQueryClient()
  return (path) => {
    endBrowserSession(null)
    queryClient.clear()
    postAuthMessage({ type: "signed-out", reason: "signed-out" })
    router.replace(path)
  }
}
