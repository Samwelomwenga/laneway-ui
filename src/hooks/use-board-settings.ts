import type { BoardSettings } from "@/types/api/board"
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { invalidateBoardAbilities } from "@/hooks/use-abilities"
import { useBoardGone } from "@/hooks/use-boards"
import { getBoardSettings, updateBoardSettings } from "@/lib/api/boards"
import { readBoard } from "@/lib/board/board-writes"
import { boardKeys, boardSettingsKeys } from "@/lib/queries/keys"

const boardSettingsQueries = {
  detail: (boardId: string) => queryOptions({
    queryKey: boardSettingsKeys.detail(boardId),
    queryFn: async ({ signal }) => getBoardSettings(boardId, signal),
  }),
}

export function useBoardSettings(boardId: string) {
  return useQuery(boardSettingsQueries.detail(boardId))
}

export function useUpdateBoardSettings(boardId: string) {
  const queryClient = useQueryClient()
  const gone = useBoardGone()
  return useMutation({
    mutationFn: async (settings: BoardSettings) => updateBoardSettings(boardId, settings),
    meta: {
      lostChange: () => "Change the board settings",
      successToast: "Saved the settings.",
    },
    onSuccess: (settings) => {
      queryClient.setQueryData(boardSettingsKeys.detail(boardId), settings)
      void queryClient.invalidateQueries({
        queryKey: boardKeys.detail(boardId),
      })
      invalidateBoardAbilities(queryClient, boardId)
    },
    onError: (error) => {
      gone(error, readBoard(queryClient, boardId)?.workspaceId)
    },
  })
}
