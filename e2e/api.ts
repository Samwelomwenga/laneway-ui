import type { BrowserContext } from "@playwright/test"
import type { EditableProfile } from "../src/types/api/user"
import type { Credentials, NewUser } from "./auth"
import { expect } from "@playwright/test"
import { TERMS_VERSION } from "../src/lib/legal/versions"
import { markVerified } from "./database"
import { API_URL } from "./stack"

const EMAIL_REQUEST_CAP = 50

type Call = {
  clientIp: string
  method?: "GET" | "POST" | "PUT" | "DELETE"
  body?: object
  cookie?: string
}

async function callAsProxy(path: string, { clientIp, method = "POST", body, cookie }: Call): Promise<Response> {
  const headers = new Headers({
    "x-forwarded-for": clientIp,
    "x-forwarded-proto": "https",
    "x-laneway-csrf": "1",
  })
  if (body !== undefined) {
    headers.set("content-type", "application/json")
  }
  if (cookie !== undefined) {
    headers.set("cookie", cookie)
  }
  return fetch(new URL(path, API_URL), {
    method,
    headers,
    body: body === undefined
      ? undefined
      : JSON.stringify(body),
  })
}

async function signInCookie(user: Credentials, clientIp: string): Promise<string> {
  const signIn = await callAsProxy("/api/v1/auth/sign-in", {
    clientIp,
    body: { email: user.email, password: user.password },
  })
  expect(signIn.status, "the API sign-in failed").toBe(200)
  return signIn.headers.getSetCookie().map(header => header.split(";", 1)[0]).join("; ")
}

/** Signs in as a new session outside the browser, then ends every session the user has. */
export async function signOutEverywhere(user: Credentials, clientIp: string): Promise<void> {
  const cookie = await signInCookie(user, clientIp)
  const signOut = await callAsProxy("/api/v1/auth/sign-out-everywhere", { clientIp, cookie })
  expect(signOut.ok, "sign out everywhere failed").toBe(true)
}

export async function leaveLaneway(user: Credentials, clientIp: string): Promise<void> {
  const cookie = await signInCookie(user, clientIp)
  const left = await callAsProxy("/api/v1/auth/delete-user", {
    clientIp,
    cookie,
    body: { password: user.password },
  })
  expect(left.ok, "leaving Laneway failed").toBe(true)
}

export async function signUpAccepting(user: NewUser, termsVersion: string, clientIp: string, timeZone = "UTC"): Promise<Response> {
  return callAsProxy("/api/v1/auth/sign-up", {
    clientIp,
    body: {
      ...user,
      language: "en-US",
      timeZone,
      termsVersion,
      ageConfirmed: true,
    },
  })
}

/** Spends the hourly email-request allowance for `clientIp`, so its next request gets a 429. */
export async function spendEmailRequests(clientIp: string): Promise<void> {
  for (let request = 0; request < EMAIL_REQUEST_CAP; request++) {
    const response = await callAsProxy("/api/v1/auth/forgot-password", {
      clientIp,
      body: { email: `e2e-${request}@example.com` },
    })
    if (response.status === 429) {
      return
    }
    expect(response.ok, "forgot password failed before its rate limit").toBe(true)
  }
  throw new Error(`forgot password took ${EMAIL_REQUEST_CAP} requests without a 429`)
}

type BoardVisibility = "Private" | "Workspace" | "Public"

type BoardRole = "Admin" | "Normal" | "Observer"

type LabelColor = "Yellow" | "Purple" | "Blue" | "Red" | "Green" | "Orange" | "Black" | "Sky" | "Pink" | "Lime"

type NewCard = Readonly<{
  title: string
  description?: string
  dueDate?: string
  isDueComplete?: boolean
  labelIds?: string[]
}>

export type ProfileExtras = Partial<Pick<EditableProfile, "bio" | "location" | "phoneNumber" | "profilePictureUrl">>

export type Seeder = Readonly<{
  profile: (user: NewUser, extras: ProfileExtras) => Promise<void>
  workspace: (name: string) => Promise<string>
  renameWorkspace: (workspaceId: string, name: string) => Promise<void>
  board: (workspaceId: string, name: string, visibility?: BoardVisibility, description?: string) => Promise<string>
  archiveBoard: (boardId: string) => Promise<void>
  deleteBoard: (boardId: string) => Promise<void>
  boardSettings: (boardId: string, settings: { addingMembers?: "Admins" | "Members", selfJoin?: boolean }) => Promise<void>
  list: (boardId: string, name: string) => Promise<string>
  card: (listId: string, card: NewCard) => Promise<string>
  label: (boardId: string, label: { name?: string, color?: LabelColor }) => Promise<string>
  checklist: (cardId: string, name: string, items: [name: string, checked: boolean][]) => Promise<string>
  archiveChecklist: (checklistId: string) => Promise<void>
  archiveList: (listId: string) => Promise<void>
  archiveCard: (cardId: string) => Promise<void>
  link: (cardId: string, url: string, name?: string) => Promise<string>
  comment: (cardId: string, text: string) => Promise<string>
  boardMember: (boardId: string, username: string, role: BoardRole) => Promise<{ userId: string }>
  boardRole: (boardId: string, userId: string, role: BoardRole) => Promise<void>
  workspaceMember: (workspaceId: string, username: string) => Promise<{ userId: string }>
  inviteToBoard: (boardId: string, email: string) => Promise<void>
  removeWorkspaceMember: (workspaceId: string, userId: string) => Promise<void>
}>

function seeder(cookie: string, clientIp: string): Seeder {
  async function create(path: string, body: object, what: string): Promise<string> {
    const response = await callAsProxy(path, { clientIp, cookie, body })
    expect(response.status, `creating ${what} failed`).toBe(201)
    const { data } = await response.json() as { data: { id: string } }
    return data.id
  }
  async function archive(path: string, what: string): Promise<void> {
    const response = await callAsProxy(path, {
      clientIp,
      cookie,
      method: "PUT",
      body: { value: true },
    })
    expect(response.ok, `archiving ${what} failed`).toBe(true)
  }
  return {
    profile: async ({ username, firstName, lastName }, extras) => {
      const response = await callAsProxy("/api/v1/profile", {
        clientIp,
        cookie,
        method: "PUT",
        body: {
          username,
          firstName,
          lastName,
          language: "en-US",
          timeZone: "UTC",
          ...extras,
        },
      })
      expect(response.ok, "changing the profile failed").toBe(true)
    },
    workspace: async name => create("/api/v1/workspaces", { name, visibility: "Private" }, `workspace ${name}`),
    board: async (workspaceId, name, visibility = "Workspace", description = "") =>
      create(`/api/v1/workspaces/${workspaceId}/boards`, { name, visibility, description }, `board ${name}`),
    list: async (boardId, name) => create(`/api/v1/boards/${boardId}/lists`, { name }, `list ${name}`),
    card: async (listId, { isDueComplete = false, ...card }) =>
      create(`/api/v1/lists/${listId}/cards`, { ...card, isDueComplete }, `card ${card.title}`),
    label: async (boardId, label) => create(`/api/v1/boards/${boardId}/labels`, label, `label ${label.name ?? label.color}`),
    checklist: async (cardId, name, items) => {
      const checklistId = await create(`/api/v1/cards/${cardId}/checklists`, { name }, `checklist ${name}`)
      for (const [itemName, isChecked] of items) {
        await create(`/api/v1/checklists/${checklistId}/check-items`, { name: itemName, isChecked }, `check item ${itemName}`)
      }
      return checklistId
    },
    archiveChecklist: async checklistId => archive(`/api/v1/checklists/${checklistId}/archived`, "the checklist"),
    archiveBoard: async boardId => archive(`/api/v1/boards/${boardId}/archived`, "the board"),
    deleteBoard: async (boardId) => {
      const response = await callAsProxy(`/api/v1/boards/${boardId}`, {
        clientIp,
        cookie,
        method: "DELETE",
      })
      expect(response.ok, "deleting the board failed").toBe(true)
    },
    archiveList: async listId => archive(`/api/v1/lists/${listId}/archived`, "the list"),
    archiveCard: async cardId => archive(`/api/v1/cards/${cardId}/archived`, "the card"),
    link: async (cardId, url, name) => create(`/api/v1/cards/${cardId}/attachments`, { url, name }, `link ${url}`),
    comment: async (cardId, text) => create(`/api/v1/cards/${cardId}/comments`, { text }, `comment ${text}`),
    renameWorkspace: async (workspaceId, name) => {
      const response = await callAsProxy(`/api/v1/workspaces/${workspaceId}`, {
        clientIp,
        cookie,
        method: "PUT",
        body: { name, visibility: "Private" },
      })
      expect(response.ok, "renaming the workspace failed").toBe(true)
    },
    boardSettings: async (boardId, settings) => {
      const current = await callAsProxy(`/api/v1/boards/${boardId}/settings`, { clientIp, cookie, method: "GET" })
      expect(current.ok, "reading the board settings failed").toBe(true)
      const { data } = await current.json() as { data: object }
      const response = await callAsProxy(`/api/v1/boards/${boardId}/settings`, {
        clientIp,
        cookie,
        method: "PUT",
        body: {
          ...data,
          ...settings,
        },
      })
      expect(response.ok, "changing the board settings failed").toBe(true)
    },
    boardMember: async (boardId, username, role) => {
      const response = await callAsProxy(`/api/v1/boards/${boardId}/members`, {
        clientIp,
        cookie,
        body: { username, role },
      })
      expect(response.ok, `adding ${username} to the board failed`).toBe(true)
      const { data } = await response.json() as { data: { user: { id: string } } }
      return { userId: data.user.id }
    },
    boardRole: async (boardId, userId, role) => {
      const response = await callAsProxy(`/api/v1/boards/${boardId}/members/${userId}`, {
        clientIp,
        cookie,
        method: "PUT",
        body: { role },
      })
      expect(response.ok, "changing the board role failed").toBe(true)
    },
    workspaceMember: async (workspaceId, username) => {
      const response = await callAsProxy(`/api/v1/workspaces/${workspaceId}/members`, {
        clientIp,
        cookie,
        body: { username, role: "Normal" },
      })
      expect(response.ok, `adding ${username} to the workspace failed`).toBe(true)
      const { data } = await response.json() as { data: { user: { id: string } } }
      return { userId: data.user.id }
    },
    inviteToBoard: async (boardId, email) => {
      const response = await callAsProxy(`/api/v1/boards/${boardId}/members`, {
        clientIp,
        cookie,
        body: { email, role: "Normal" },
      })
      expect(response.status, `inviting ${email} to the board failed`).toBe(201)
    },
    removeWorkspaceMember: async (workspaceId, userId) => {
      const response = await callAsProxy(`/api/v1/workspaces/${workspaceId}/members/${userId}`, {
        clientIp,
        cookie,
        method: "DELETE",
      })
      expect(response.ok, "removing the workspace member failed").toBe(true)
    },
  }
}

/** Seeds as the user signed in to `context`, through the cookies the browser holds. */
export async function seedAs(context: BrowserContext, clientIp: string): Promise<Seeder> {
  const cookies = await context.cookies()
  return seeder(cookies.map(({ name, value }) => `${name}=${value}`).join("; "), clientIp)
}

/** Signs up and verifies `user` outside the browser, then seeds as them. */
export async function seedAsNewUser(user: NewUser, clientIp: string, timeZone = "UTC"): Promise<Seeder> {
  const signUp = await signUpAccepting(user, TERMS_VERSION, clientIp, timeZone)
  expect(signUp.ok, "the API sign-up failed").toBe(true)
  await markVerified(user.email)
  return seeder(await signInCookie(user, clientIp), clientIp)
}

export function envelope(data: unknown) {
  return {
    success: true,
    message: "OK",
    data,
    statusCode: 200,
    errors: null,
    traceId: null,
  }
}

/** A laneway-api failure envelope, for answering one request through `page.route`. */
export function apiFailure(status: number, message: string, code: string) {
  return {
    status,
    contentType: "application/json",
    body: JSON.stringify({
      success: false,
      message,
      data: null,
      statusCode: status,
      errors: [
        { field: null, code, message },
      ],
      traceId: "trace",
    }),
  }
}
