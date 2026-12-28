import type { GoogleSignUpPrefill } from "@/types/api/auth"
import { cleanup, screen, waitForElementToBeRemoved } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { GoogleSignUp } from "@/app/(public)/sign-up/google/google-sign-up"
import { finishGoogleSignUp, getGoogleSignUp, usernameAvailable } from "@/lib/api/auth"
import { NetworkError } from "@/lib/api/errors"
import { pendingSignUpEmail } from "@/lib/auth/pending-sign-up"
import { TERMS_VERSION } from "@/lib/legal/versions"
import { apiError } from "@/test/api-errors"
import { postedAuthMessages, renderWithQueries, stubBroadcastChannel } from "@/test/render"

vi.mock("@/lib/api/auth")

const router = vi.hoisted(() => ({
  replace: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}))

const loadPage = vi.fn()

const TERMS_CHECKBOX = "I agree to the Terms of Service and have read the Privacy policy"
const AGE_CHECKBOX = "I am 18 or older"

const ada: GoogleSignUpPrefill = {
  email: "ada.odhiambo@gmail.com",
  emailTrusted: true,
  firstName: "Ada",
  lastName: "Odhiambo",
  photoUrl: null,
  returnTo: "/w/1?tab=a",
}

function takeUsernames(...taken: string[]) {
  vi.mocked(usernameAvailable).mockImplementation(async name => !taken.includes(name))
}

async function open(prefill: Partial<GoogleSignUpPrefill> = {}) {
  vi.mocked(getGoogleSignUp).mockResolvedValue({
    ...ada,
    ...prefill,
  })
  renderWithQueries(<GoogleSignUp />)
  await screen.findByLabelText("Username")
}

const INVITED_KEY = "lnw:invited-email"

const DIFFERENT_ADDRESS = "That's a different address"

async function openInvited(invited: string, prefill: Partial<GoogleSignUpPrefill> = {}) {
  sessionStorage.setItem(INVITED_KEY, invited)
  vi.mocked(getGoogleSignUp).mockResolvedValue({
    ...ada,
    ...prefill,
  })
  renderWithQueries(<GoogleSignUp />)
  await waitForElementToBeRemoved(screen.queryByText("One moment…"))
  return screen.getByRole("heading", { level: 1 })
}

const noGoogleSignUp = apiError(401, [
  { field: null, code: "noGoogleSignUp" },
])

function expectStartAgain(reason: string, returnTo: string) {
  const heading = screen.getByRole("heading", { level: 1, name: "Start again with Google" })
  expect(document.activeElement).toBe(heading)
  expect(screen.getByText(reason)).toBeTruthy()
  expect(screen.getByText("Continue with Google").getAttribute("href")).toBe(`/api/v1/auth/google/start?returnTo=${returnTo}`)
  expect(screen.queryByLabelText("Username")).toBeNull()
}

function valueOf(label: string) {
  return screen.getByLabelText<HTMLInputElement>(label).value
}

function signUpButton() {
  return screen.getByRole<HTMLButtonElement>("button", { name: "Sign up" })
}

async function tick(name: string) {
  await userEvent.click(screen.getByRole("checkbox", { name }))
}

async function submit() {
  await tick(TERMS_CHECKBOX)
  await tick(AGE_CHECKBOX)
  await userEvent.click(signUpButton())
}

beforeEach(() => {
  takeUsernames()
  stubBroadcastChannel()
  vi.spyOn(location, "replace").mockImplementation(loadPage)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
  sessionStorage.clear()
  postedAuthMessages.length = 0
})

describe("googleSignUp", () => {
  it("says who is signing up and fills in the names from Google", async () => {
    await open()

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Almost done")
    expect(screen.getByText("ada.odhiambo@gmail.com")).toBeTruthy()
    expect(screen.queryByLabelText("Email")).toBeNull()
    expect(valueOf("First name")).toBe("Ada")
    expect(valueOf("Last name")).toBe("Odhiambo")
  })

  it.each([
    ["ada.odhiambo@gmail.com", [], "ada-odhiambo"],
    [
      "ada.odhiambo@gmail.com",
      ["ada-odhiambo"],
      "adaodhiambo",
    ],
    [
      "ada.odhiambo@gmail.com",
      ["ada-odhiambo", "adaodhiambo"],
      "ada",
    ],
    [
      "ada.odhiambo@gmail.com",
      ["ada-odhiambo", "adaodhiambo", "ada"],
      "adaodhiambo1",
    ],
    ["Ada_O+boards@example.com", [], "ada_o"],
    ["al@example.com", [], "al1"],
    ["josé.núñez@example.com", [], "jose-nunez"],
    [".-ada-.@example.com", [], "ada"],
    [
      `${"a".repeat(60)}@example.com`,
      [],
      "a".repeat(50),
    ],
  ])("suggests the first free username for %s when %j are taken", async (email, taken, username) => {
    takeUsernames(...taken)

    await open({ email })

    expect(valueOf("Username")).toBe(username)
    expect(await screen.findByText("That one's free.")).toBeTruthy()
  })

  it("still opens when the username check fails", async () => {
    vi.mocked(usernameAvailable).mockRejectedValue(new NetworkError(new TypeError("offline")))

    await open()

    expect(valueOf("Username")).toBe("ada-odhiambo")
    expect(await screen.findByText("Couldn't check that name right now. We'll check it when you sign up.")).toBeTruthy()
  })

  it("leaves the username empty when every suggestion is taken", async () => {
    vi.mocked(usernameAvailable).mockResolvedValue(false)

    await open()

    expect(valueOf("Username")).toBe("")
  })

  it("keeps Sign up disabled until both boxes are ticked", async () => {
    await open()
    expect(signUpButton().disabled).toBe(true)

    await tick(TERMS_CHECKBOX)
    expect(signUpButton().disabled).toBe(true)

    await tick(AGE_CHECKBOX)
    expect(signUpButton().disabled).toBe(false)
  })

  it("asks for a last name when Google sent none", async () => {
    await open({ lastName: null })

    await submit()

    expect(await screen.findByText("Enter your last name.")).toBeTruthy()
    expect(finishGoogleSignUp).not.toHaveBeenCalled()
  })

  it("sends the edited fields, then opens returnTo signed in", async () => {
    vi.mocked(finishGoogleSignUp).mockResolvedValue({ signedIn: true })
    await open()
    await userEvent.clear(screen.getByLabelText("First name"))
    await userEvent.type(screen.getByLabelText("First name"), "Adaeze")

    await submit()

    await vi.waitFor(() => expect(loadPage).toHaveBeenCalledWith("/w/1?tab=a"))
    expect(finishGoogleSignUp).toHaveBeenCalledWith({
      email: "ada.odhiambo@gmail.com",
      firstName: "Adaeze",
      lastName: "Odhiambo",
      username: "ada-odhiambo",
      language: navigator.language,
      timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
      termsVersion: TERMS_VERSION,
      ageConfirmed: true,
      keepPhoto: true,
    }, expect.anything())
    expect(postedAuthMessages).toEqual([
      { type: "signed-in" },
    ])
  })

  it("keeps the busy form on screen while returnTo loads, without reading the used sign-up again", async () => {
    vi.mocked(finishGoogleSignUp).mockResolvedValue({ signedIn: true })
    await open()

    await submit()

    await vi.waitFor(() => expect(loadPage).toHaveBeenCalled())
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "One moment…" }).disabled).toBe(true)
    expect(getGoogleSignUp).toHaveBeenCalledOnce()
  })

  it.each(["https://evil.test/", "//evil.test", "/sign-up/google"])("opens the home page for the unsafe returnTo %s", async (returnTo) => {
    vi.mocked(finishGoogleSignUp).mockResolvedValue({ signedIn: true })
    await open({ returnTo })

    await submit()

    await vi.waitFor(() => expect(loadPage).toHaveBeenCalledWith("/"))
  })

  it("says up front that an untrusted email gets a link, then ends on check your email", async () => {
    vi.mocked(finishGoogleSignUp).mockResolvedValue({ signedIn: false })
    await open({ email: "ada@kilimo.example", emailTrusted: false })
    expect(screen.getByRole("status").textContent).toBe("We'll email this address a link to confirm it's yours. You can sign in once you open it.")

    await submit()

    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith("/check-your-email"))
    expect(pendingSignUpEmail()).toBe("ada@kilimo.example")
    expect(loadPage).not.toHaveBeenCalled()
  })

  it("promises no link for a trusted email", async () => {
    await open()

    expect(screen.queryByRole("status")).toBeNull()
  })

  it("offers to start again when the page opens with no live sign-up", async () => {
    vi.mocked(getGoogleSignUp).mockRejectedValue(noGoogleSignUp)
    renderWithQueries(<GoogleSignUp />)

    await screen.findByText("Continue with Google")

    expectStartAgain("A Google sign-up times out after 30 minutes, and we don't keep anything from it. Pick your Google account again to carry on.", "%2F")
  })

  it("offers to start again, with the same returnTo, when the sign-up times out before the submit", async () => {
    vi.mocked(finishGoogleSignUp).mockRejectedValue(noGoogleSignUp)
    await open()

    await submit()
    await screen.findByText("Continue with Google")

    expectStartAgain("A Google sign-up times out after 30 minutes, and we don't keep anything from it. Pick your Google account again to carry on.", "%2Fw%2F1%3Ftab%3Da")
  })

  it("offers to start again, without saying it timed out, when someone took the Google identity or the email", async () => {
    vi.mocked(finishGoogleSignUp).mockRejectedValue(apiError(409, [
      { field: null, code: "duplicate" },
    ]))
    await open()

    await submit()
    await screen.findByText("Continue with Google")

    expectStartAgain("Someone signed up with that Google account or email while this page was open. Pick your Google account again to carry on.", "%2Fw%2F1%3Ftab%3Da")
  })

  describe("when another tab picked another Google account", () => {
    const grace: GoogleSignUpPrefill = {
      ...ada,
      email: "grace.wanjiru@gmail.com",
      firstName: "Grace",
      lastName: "Wanjiru",
    }

    const REPLACED = "You picked this Google account in another tab, so we switched to it. Check your details, then sign up."

    function replaceSignUp() {
      vi.mocked(getGoogleSignUp).mockResolvedValue(grace)
      vi.mocked(finishGoogleSignUp).mockRejectedValueOnce(apiError(409, [
        { field: null, code: "googleSignUpReplaced" },
      ])).mockResolvedValue({ signedIn: true })
    }

    it("shows that account and waits for a new Sign up", async () => {
      await open()
      replaceSignUp()

      await submit()

      expect(await screen.findByText(REPLACED)).toBeTruthy()
      expect(screen.getByText("grace.wanjiru@gmail.com")).toBeTruthy()
      expect(valueOf("First name")).toBe("Grace")
      expect(valueOf("Username")).toBe("grace-wanjiru")
      expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1, name: "Almost done" }))
      expect(signUpButton().disabled).toBe(true)
      expect(finishGoogleSignUp).toHaveBeenCalledOnce()

      await submit()

      await vi.waitFor(() => expect(loadPage).toHaveBeenCalledWith("/w/1?tab=a"))
      expect(finishGoogleSignUp).toHaveBeenLastCalledWith(expect.objectContaining({
        email: "grace.wanjiru@gmail.com",
        firstName: "Grace",
      }), expect.anything())
    })

    it("stops an invited person whose invite went to the first account", async () => {
      await openInvited(ada.email)
      replaceSignUp()

      await submit()

      expect(await screen.findByRole("heading", { level: 1, name: DIFFERENT_ADDRESS })).toBeTruthy()
      expect(finishGoogleSignUp).toHaveBeenCalledOnce()
    })
  })

  it("keeps the form and marks the username when someone just took it", async () => {
    vi.mocked(finishGoogleSignUp).mockRejectedValue(apiError(409, [
      { field: "username", code: "duplicate" },
    ]))
    await open()

    await submit()

    expect(await screen.findByText("Someone already has that username. Try another.")).toBeTruthy()
    expect(signUpButton().disabled).toBe(false)
  })

  it("reloads the page when the terms changed", async () => {
    const reload = vi.spyOn(location, "reload").mockImplementation(() => {})
    vi.mocked(finishGoogleSignUp).mockRejectedValue(apiError(400, [
      { field: "termsVersion", code: "staleTerms" },
    ]))
    await open()

    await submit()

    await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce())
  })

  it("counts down Retry-After on a 429", async () => {
    vi.mocked(finishGoogleSignUp).mockRejectedValue(apiError(429, [], 300))
    await open()

    await submit()

    expect(await screen.findByText("Try again in about 5 minutes.")).toBeTruthy()
  })

  it("loads the sign-up again on request when the first read failed", async () => {
    vi.mocked(getGoogleSignUp).mockRejectedValueOnce(apiError(500)).mockResolvedValue(ada)
    renderWithQueries(<GoogleSignUp />)
    expect((await screen.findByRole("alert")).textContent).toBe("Something went wrong. Try again.")

    await userEvent.click(screen.getByRole("button", { name: "Try again" }))

    expect(await screen.findByLabelText("Username")).toBeTruthy()
  })

  it("restarts the flow from Pick another", async () => {
    await open()

    expect(screen.getByRole("link", { name: "Pick another" }).getAttribute("href")).toBe("/api/v1/auth/google/start?returnTo=%2Fw%2F1%3Ftab%3Da")
  })

  it("leaves the photo out once the user removes it, and brings it back", async () => {
    vi.mocked(finishGoogleSignUp).mockRejectedValue(apiError(500))
    await open({ photoUrl: "https://lh3.googleusercontent.com/a/ada" })

    await userEvent.click(screen.getByRole("button", { name: "Remove photo" }))
    await submit()
    await vi.waitFor(() => expect(finishGoogleSignUp).toHaveBeenLastCalledWith(expect.objectContaining({ keepPhoto: false }), expect.anything()))

    await userEvent.click(screen.getByRole("button", { name: "Use my Google photo" }))
    await userEvent.click(signUpButton())
    await vi.waitFor(() => expect(finishGoogleSignUp).toHaveBeenLastCalledWith(expect.objectContaining({ keepPhoto: true }), expect.anything()))
  })

  it("offers no photo control when Google sent no photo", async () => {
    await open()

    expect(screen.queryByRole("button", { name: "Remove photo" })).toBeNull()
  })

  it("stops before Almost done when the invite went to another address", async () => {
    const heading = await openInvited("ada@laneway.test")

    expect(heading.textContent).toBe(DIFFERENT_ADDRESS)
    expect(document.activeElement).toBe(heading)
    expect(screen.getByText(/Your invite went to/).textContent).toBe("Your invite went to ada@laneway.test, and you picked ada.odhiambo@gmail.com. Signing up with this one won't use your invite.")
    expect(screen.queryByLabelText("Username")).toBeNull()
  })

  it("offers another Google account, keeping the invited address for the next answer", async () => {
    await openInvited("ada@laneway.test")

    const another = screen.getByText("Pick another Google account")

    expect(another.getAttribute("href")).toBe("/api/v1/auth/google/start?returnTo=%2Fw%2F1%3Ftab%3Da")
    expect(sessionStorage.getItem(INVITED_KEY)).toBe("ada@laneway.test")
  })

  it("offers a password with the invited address", async () => {
    await openInvited("ada+work@laneway.test")

    const password = screen.getByText("Use a password with ada+work@laneway.test")

    expect(password.getAttribute("href")).toBe("/sign-up#email=ada%2Bwork%40laneway.test&with=password")
  })

  it("carries on without the invite, and forgets it, so a reload doesn't ask again", async () => {
    await openInvited("ada@laneway.test")

    await userEvent.click(screen.getByRole("button", { name: "Carry on without the invite" }))

    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1, name: "Almost done" }))
    expect(screen.getByLabelText("Username")).toBeTruthy()
    expect(sessionStorage.getItem(INVITED_KEY)).toBeNull()
  })

  it("goes straight to Almost done when the invite went to Google's email", async () => {
    const heading = await openInvited(ada.email)

    expect(heading.textContent).toBe("Almost done")
    expect(screen.queryByRole("status")).toBeNull()
  })

  it("tells an invited person with an untrusted email that their invite goes through once they open the link", async () => {
    await openInvited(ada.email, { emailTrusted: false })

    expect(screen.getByRole("status").textContent).toBe("We'll email this address a link to confirm it's yours. Your invite goes through once you open it.")
  })

  it("promises nothing about the invite to someone who carried on without the invite", async () => {
    await openInvited("ada@laneway.test", { emailTrusted: false })

    await userEvent.click(screen.getByRole("button", { name: "Carry on without the invite" }))

    expect(screen.getByRole("status").textContent).toBe("We'll email this address a link to confirm it's yours. You can sign in once you open it.")
  })

  it.each([
    [true, loadPage],
    [false, router.replace],
  ])("forgets the invited address once the sign-up finishes with signedIn %s", async (signedIn, leave) => {
    vi.mocked(finishGoogleSignUp).mockResolvedValue({ signedIn })
    await openInvited(ada.email)

    await submit()

    await vi.waitFor(() => expect(leave).toHaveBeenCalled())
    expect(sessionStorage.getItem(INVITED_KEY)).toBeNull()
  })
})
