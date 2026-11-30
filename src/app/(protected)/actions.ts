"use server"

import { cookies, headers } from "next/headers"
import { relayApiCookies } from "@/lib/api/relay"
import { callApi } from "@/lib/api/server-client"

export type SignOutResult = { status: "signedOut" | "failed" }

export async function signOut(): Promise<SignOutResult> {
  const incoming = await headers()
  const reply = await callApi("/api/v1/auth/sign-out", { method: "POST", incoming }).catch(() => null)
  const sessionGone = reply?.response.ok === true || reply?.status === 401
  if (!reply || !sessionGone) {
    return { status: "failed" }
  }
  relayApiCookies(reply.response, await cookies())
  return { status: "signedOut" }
}
