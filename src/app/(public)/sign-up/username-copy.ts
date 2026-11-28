export const USERNAME_COPY = {
  hint: "3 to 50 characters: a-z, 0-9, _ and -.",
  empty: "Pick a username.",
  format: "Use 3 to 50 of a-z, 0-9, _ and -, starting with a letter or digit.",
  taken: "Someone already has that username. Try another.",
  available: "That one's free.",
  checking: "Checking…",
} as const

const USERNAME = /^[a-z0-9][a-z0-9_-]{2,49}$/

/** laneway-api's `Usernames.Normalize`: trim, then lowercase ASCII letters only. */
export function normalizeUsername(username: string): string {
  return username.trim().replaceAll(/[A-Z]/g, letter => letter.toLowerCase())
}

export function isUsername(name: string): boolean {
  return USERNAME.test(name)
}
