import type { AttachmentTile } from "@/types/attachments"
import { useQueryClient } from "@tanstack/react-query"
import { toastManager } from "@/components/ui/toast"
import { contentUrl, refreshAttachmentAccess } from "@/lib/api/attachments"
import { ApiError, SessionEndedError } from "@/lib/api/errors"
import { cardKeys } from "@/lib/queries/keys"

export function useOpenAttachment(cardId: string) {
  const queryClient = useQueryClient()

  return async (tile: AttachmentTile) => {
    try {
      await refreshAttachmentAccess(tile.id)
    }
    catch (error) {
      if (error instanceof SessionEndedError)
        return
      if (error instanceof ApiError && error.status === 404) {
        void queryClient.invalidateQueries({
          queryKey: cardKeys.detail(cardId),
        })
        toastManager.add({ title: "That attachment was already deleted.", type: "error" })
        return
      }
      toastManager.add({ title: "Couldn't open the attachment.", type: "error" })
      return
    }
    window.location.assign(contentUrl(tile.id))
  }
}
