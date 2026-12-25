"use client"

import { useQuery } from "@tanstack/react-query"
import { PendingDeletion } from "@/app/(protected)/pending-deletion"
import { profileQueries } from "@/hooks/use-profile"

export function DeletionGate({ children }: Readonly<{ children: React.ReactNode }>) {
  const profile = useQuery(profileQueries.me()).data
  if (profile !== undefined && profile.deletionDate !== null) {
    return <PendingDeletion deletionDate={profile.deletionDate} timeZone={profile.timeZone} />
  }
  return <>{children}</>
}
