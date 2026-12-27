"use client"

import { useQuery } from "@tanstack/react-query"
import { useEffect } from "react"
import { toastManager } from "@/components/ui/toast"
import { profileQueries } from "@/hooks/use-profile"
import { forgetLostChanges, lostChangesNotice, readLostChanges } from "@/lib/auth/lost-changes"

export function LostChangesWatch() {
  const userId = useQuery({
    ...profileQueries.me(),
    select: profile => profile.id,
  }).data

  useEffect(() => {
    if (userId === undefined) {
      return
    }
    const notice = lostChangesNotice(readLostChanges(userId))
    forgetLostChanges()
    if (notice !== null) {
      toastManager.add({
        title: notice.heading,
        description: (
          <ul className="list-disc ps-5">
            {notice.descriptions.map(description => <li key={description}>{description}</li>)}
          </ul>
        ),
        type: "error",
        timeout: 0,
      })
    }
  }, [userId])

  return null
}
