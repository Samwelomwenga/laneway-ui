import { queryOptions } from "@tanstack/react-query"
import { getProfile } from "@/lib/api/profile"
import { profileKeys } from "@/lib/queries/keys"

export const profileQueries = {
  me: () => queryOptions({
    queryKey: profileKeys.me(),
    queryFn: async ({ signal }) => getProfile(signal),
  }),
}
