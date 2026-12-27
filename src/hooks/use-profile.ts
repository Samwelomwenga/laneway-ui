import type { QueryClient } from "@tanstack/react-query"
import type { Profile } from "@/types/api/user"
import { queryOptions, useQuery } from "@tanstack/react-query"
import { getProfile } from "@/lib/api/profile"
import { profileKeys } from "@/lib/queries/keys"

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
