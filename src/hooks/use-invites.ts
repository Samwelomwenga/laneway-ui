import { useMutation } from "@tanstack/react-query"
import { unsubscribeInvites } from "@/lib/api/invites"

export function useUnsubscribeInvites() {
  return useMutation({ mutationFn: unsubscribeInvites })
}
