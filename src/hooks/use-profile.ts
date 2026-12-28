import type { QueryClient } from "@tanstack/react-query"
import type { Profile } from "@/types/api/user"
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toastManager } from "@/components/ui/toast"
import { getProfile, updateProfile } from "@/lib/api/profile"
import { toastWriteFailure, visibleWriteFailure } from "@/lib/board/board-writes"
import { boardMemberKeys, profileKeys, workspaceMemberKeys } from "@/lib/queries/keys"
import { runScoped } from "@/lib/queries/scoped-mutation"

export const profileQueries = {
  me: () => queryOptions({
    queryKey: profileKeys.me(),
    queryFn: async ({ signal }) => getProfile(signal),
  }),
}

export function cachedUserId(queryClient: QueryClient): string | undefined {
  return queryClient.getQueryData<Profile>(profileKeys.me())?.id
}

export function useTimeZone(): string {
  return useQuery({
    ...profileQueries.me(),
    select: profile => profile.timeZone,
  }).data ?? "UTC"
}

/** True until the profile loads. */
export function useHasPassword(): boolean {
  return useQuery({
    ...profileQueries.me(),
    select: profile => profile.hasPassword,
  }).data ?? true
}

const PHOTO_SCOPE = "profilePhoto"

async function showSavedPhoto(queryClient: QueryClient, saved: Profile): Promise<void> {
  const { queryKey } = profileQueries.me()
  await queryClient.cancelQueries({ queryKey })
  queryClient.setQueryData(queryKey, saved)
  void queryClient.invalidateQueries({ queryKey: boardMemberKeys.root })
  void queryClient.invalidateQueries({ queryKey: workspaceMemberKeys.root })
}

function refetchProfile(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({
    queryKey: profileKeys.me(),
  })
}

type PhotoOffer = Readonly<{ title: string, action: string, type?: "error" }>

function offerPhotoBack(queryClient: QueryClient, url: string, { action, ...toast }: PhotoOffer): void {
  const toastId = toastManager.add({
    ...toast,
    actionProps: {
      children: action,
      onClick() {
        toastManager.close(toastId)
        restorePhoto(queryClient, url)
      },
    },
  })
}

function restorePhoto(queryClient: QueryClient, url: string): void {
  runScoped(queryClient, PHOTO_SCOPE, {
    mutationFn: async (profilePictureUrl: string) => updateProfile({ profilePictureUrl }),
    meta: {
      lostChange: () => "Put your photo back",
    },
    onSuccess: async saved => showSavedPhoto(queryClient, saved),
    onError: (error) => {
      refetchProfile(queryClient)
      const title = visibleWriteFailure(error, "Couldn't put your photo back.", [403])
      if (title !== undefined) {
        offerPhotoBack(queryClient, url, { title, action: "Try again", type: "error" })
      }
    },
  }, url)
}

export function useRemovePhoto() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (_: { removedUrl: string }) => updateProfile({ profilePictureUrl: null }),
    scope: { id: PHOTO_SCOPE },
    meta: {
      lostChange: () => "Remove your photo",
    },
    onSuccess: async (saved, { removedUrl }) => {
      await showSavedPhoto(queryClient, saved)
      offerPhotoBack(queryClient, removedUrl, { title: "Removed your photo.", action: "Undo" })
    },
    onError: (error) => {
      refetchProfile(queryClient)
      toastWriteFailure(error, "Couldn't remove your photo.", [403])
    },
  })
}
