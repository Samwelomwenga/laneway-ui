"use client"

import type { ProofKind } from "@/types/auth"
import type { LinkToken } from "@/types/email-link"
import { useEffect, useState, useSyncExternalStore } from "react"
import { fragmentParam } from "@/lib/url-fragment"

const UNREAD: LinkToken = { state: "unread" }

const MISSING: LinkToken = { state: "missing" }

type Opening = Readonly<{ count: number, fragmentToken: string | null, proof: ProofKind }>

function stripFragment() {
  if (location.hash !== "") {
    history.replaceState(null, "", location.pathname + location.search)
  }
}

/** laneway-api adds `proof=google` to an undo link when only Google can undo the change. */
function readFragment(): Omit<Opening, "count"> {
  return {
    fragmentToken: fragmentParam("token"),
    proof: fragmentParam("proof") === "google"
      ? "google"
      : "password",
  }
}

function createLinkTokenStore() {
  let opening: Opening | undefined
  const read = (): Opening => {
    opening ??= {
      count: 1,
      ...readFragment(),
    }
    return opening
  }
  const subscribe = (onChange: () => void): (() => void) => {
    const listener = () => {
      opening = {
        count: read().count + 1,
        ...readFragment(),
      }
      stripFragment()
      onChange()
    }
    addEventListener("hashchange", listener)
    return () => removeEventListener("hashchange", listener)
  }
  return { read, subscribe }
}

function notReadOnServer(): undefined {
  return undefined
}

export function useLinkToken(): LinkToken {
  const [store] = useState(createLinkTokenStore)
  const opening = useSyncExternalStore(store.subscribe, store.read, notReadOnServer)

  // Next routes replaceState through its router, so the first strip can't run during render.
  useEffect(stripFragment, [])

  if (opening === undefined) {
    return UNREAD
  }
  return opening.fragmentToken === null
    ? MISSING
    : {
        state: "present",
        value: opening.fragmentToken,
        opening: opening.count,
        proof: opening.proof,
      }
}

/** Changes each time a link is opened, the same link included, so a page keyed by it starts over. */
export function linkTokenKey(token: LinkToken): string {
  switch (token.state) {
    case "present":
      return `opening:${token.opening}`
    case "unread":
    case "missing":
      return token.state
  }
}
