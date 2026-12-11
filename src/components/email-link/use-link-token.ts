"use client"

import type { LinkToken } from "@/types/email-link"
import { useEffect, useState, useSyncExternalStore } from "react"
import { fragmentParam } from "@/lib/url-fragment"

const UNREAD: LinkToken = { state: "unread" }

const MISSING: LinkToken = { state: "missing" }

function stripFragment() {
  if (location.hash !== "") {
    history.replaceState(null, "", location.pathname + location.search)
  }
}

function createLinkTokenStore() {
  let fragmentToken: string | null | undefined
  const read = (): string | null => {
    fragmentToken ??= fragmentParam("token")
    return fragmentToken
  }
  const subscribe = (onChange: () => void): (() => void) => {
    const listener = () => {
      fragmentToken = fragmentParam("token")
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
  const fragmentToken = useSyncExternalStore(store.subscribe, store.read, notReadOnServer)

  // Next routes replaceState through its router, so the first strip can't run during render.
  useEffect(stripFragment, [])

  switch (fragmentToken) {
    case undefined:
      return UNREAD
    case null:
      return MISSING
    default:
      return { state: "present", value: fragmentToken }
  }
}

export function linkTokenKey(token: LinkToken): string {
  switch (token.state) {
    case "present":
      return `token:${token.value}`
    case "unread":
    case "missing":
      return token.state
  }
}
