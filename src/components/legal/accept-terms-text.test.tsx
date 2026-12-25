import type { LegalDocument, TermsVersion } from "@/types/legal"
import { cleanup, render, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { AcceptTermsText } from "@/components/legal/accept-terms-text"

afterEach(cleanup)

function version(effective: TermsVersion["effective"], whatChanged: string[]): TermsVersion {
  return {
    effective,
    whatChanged,
    intro: [`Intro of ${effective}.`],
    sections: [
      {
        id: "rules",
        heading: "Rules",
        blocks: [`Rules of ${effective}.`],
      },
    ],
  }
}

const TERMS: LegalDocument<TermsVersion> = {
  title: "Terms of Service",
  path: "/terms",
  versions: [
    version("2027-06-01", ["Boards can be public."]),
    version("2027-03-01", ["You can upload files."]),
    version("2026-12-23", []),
  ],
}

function changes(): (string | null)[] {
  return within(screen.getByRole("list", { name: "What changed" })).getAllByRole("listitem").map(item => item.textContent)
}

describe("acceptTermsText", () => {
  it("names both versions' dates", () => {
    render(<AcceptTermsText terms={TERMS} acceptedVersion="2027-03-01" />)

    expect(screen.getByText("New terms took effect on June 1, 2027. You accepted the ones from March 1, 2027. Accept the new terms to keep using Laneway.")).toBeDefined()
    expect(changes()).toEqual(["Boards can be public."])
  })

  it("lists every change since the accepted version, newest first", () => {
    render(<AcceptTermsText terms={TERMS} acceptedVersion="2026-12-23" />)

    expect(changes()).toEqual(["Boards can be public.", "You can upload files."])
  })

  it("leaves out the accepted date and older changes when the API doesn't name a version", () => {
    render(<AcceptTermsText terms={TERMS} acceptedVersion={null} />)

    expect(screen.getByText("New terms took effect on June 1, 2027. Accept the new terms to keep using Laneway.")).toBeDefined()
    expect(changes()).toEqual(["Boards can be public."])
  })

  it("has no changes list when nothing is listed", () => {
    render(
      <AcceptTermsText
        terms={{
          ...TERMS,
          versions: [
            version("2026-12-23", []),
          ],
        }}
        acceptedVersion="2026-12-01"
      />,
    )

    expect(screen.queryByText("What changed")).toBeNull()
  })

  it("shows the whole new terms in a box the keyboard can scroll", () => {
    render(<AcceptTermsText terms={TERMS} acceptedVersion="2027-03-01" />)

    const box = screen.getByRole("region", { name: "Terms of Service" })
    expect(box.tabIndex).toBe(0)
    expect(within(box).getByText("Intro of 2027-06-01.")).toBeDefined()
    expect(within(box).getByText("Rules of 2027-06-01.")).toBeDefined()
  })
})
