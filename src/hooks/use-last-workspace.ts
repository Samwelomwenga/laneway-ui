"use client"

import { useSyncExternalStore } from "react"

const LAST_WORKSPACE_KEY = "laneway:last-workspace"

const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  addEventListener("storage", listener)
  return () => {
    listeners.delete(listener)
    removeEventListener("storage", listener)
  }
}

function readLastWorkspace(): string | null {
  return localStorage.getItem(LAST_WORKSPACE_KEY)
}

function notify(): void {
  for (const listener of listeners) {
    listener()
  }
}

export function rememberWorkspace(workspaceId: string): void {
  if (readLastWorkspace() === workspaceId) {
    return
  }
  localStorage.setItem(LAST_WORKSPACE_KEY, workspaceId)
  notify()
}

export function forgetWorkspace(workspaceId: string): void {
  if (readLastWorkspace() !== workspaceId) {
    return
  }
  localStorage.removeItem(LAST_WORKSPACE_KEY)
  notify()
}

/** The workspace `/w/<id>` last loaded, or `null` on the server and before any visit. */
export function useLastWorkspace(): string | null {
  return useSyncExternalStore(subscribe, readLastWorkspace, () => null)
}
