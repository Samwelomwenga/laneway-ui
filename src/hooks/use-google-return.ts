"use client"

import type { GoogleReturn } from "@/types/auth"
import { usePathname } from "next/navigation"
import { parseAsString, useQueryStates } from "nuqs"
import { useEffect, useState } from "react"

const googleReturnParsers = {
  googleLinked: parseAsString,
  googleConfirmed: parseAsString,
  googleError: parseAsString,
}

const NOTHING: GoogleReturn = { linked: false, confirmed: false, error: null }

/**
 * Reads what laneway-api put in the URL after a trip to Google, then takes it out of the URL.
 *
 * Next hides a page the user leaves instead of unmounting it, so `visit` changes once they leave. A
 * component keyed by it starts over, without the old message.
 */
export function useGoogleReturn(): { visit: number, googleReturn: GoogleReturn } {
  const pathname = usePathname()
  const [query, setQuery] = useQueryStates(googleReturnParsers)
  const [state, setState] = useState(() => ({
    visit: 0,
    pathname,
    googleReturn: {
      linked: query.googleLinked === "1",
      confirmed: query.googleConfirmed === "1",
      error: query.googleError,
    },
  }))

  if (state.pathname !== pathname) {
    setState({
      visit: state.visit + 1,
      pathname,
      googleReturn: NOTHING,
    })
  }

  const inUrl = Object.values(query).some(value => value !== null)
  useEffect(() => {
    if (inUrl) {
      void setQuery(null)
    }
  }, [inUrl, setQuery])

  return { visit: state.visit, googleReturn: state.googleReturn }
}
