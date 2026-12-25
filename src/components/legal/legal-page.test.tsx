import type { LegalDocument } from "@/types/legal"
import { cleanup, render, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { LegalPage } from "@/components/legal/legal-page"

afterEach(cleanup)

const OLD = {
  effective: "2026-12-23",
  intro: ["Old intro."],
  sections: [
    {
      id: "old",
      heading: "Old section",
      blocks: ["Old text."],
    },
  ],
} as const

const NEW = {
  effective: "2027-03-01",
  intro: ["New intro."],
  sections: [
    {
      id: "first",
      heading: "First",
      blocks: [
        "A paragraph.",
        ["One item", "Another item"],
      ],
    },
    {
      id: "second",
      heading: "Second",
      blocks: ["More text."],
    },
  ],
} as const

const TWO_VERSIONS: LegalDocument = {
  title: "Terms of Service",
  path: "/terms",
  versions: [NEW, OLD],
}

const ONE_VERSION: LegalDocument = {
  title: "Terms of Service",
  path: "/terms",
  versions: [OLD],
}

describe("legalPage", () => {
  it("shows the title, the date it took effect, and every section", () => {
    render(<LegalPage document={TWO_VERSIONS} version={NEW} />)

    expect(screen.getByRole("heading", { level: 1, name: "Terms of Service" })).toBeDefined()
    expect(screen.getByText("In effect from March 1, 2027.")).toBeDefined()
    expect(screen.getByRole("heading", { level: 2, name: "First" })).toBeDefined()
    expect(screen.getByText("A paragraph.")).toBeDefined()
    expect(screen.getByText("Another item").closest("ul")?.textContent).toBe("One itemAnother item")
  })

  it("lists the section headings in a contents column that links to each", () => {
    render(<LegalPage document={TWO_VERSIONS} version={NEW} />)

    const contents = screen.getByRole("navigation", { name: "Contents" })
    const links = within(contents).getAllByRole("link")
    expect(links.map(link => [
      link.textContent,
      link.getAttribute("href"),
    ])).toEqual([
      ["First", "#first"],
      ["Second", "#second"],
    ])
    expect(contents.className).toContain("max-md:hidden")
  })

  it("has no earlier versions list for a document's first version", () => {
    render(<LegalPage document={ONE_VERSION} version={OLD} />)

    expect(screen.queryByText("Earlier versions")).toBeNull()
  })

  it("links each earlier version at its own address", () => {
    render(<LegalPage document={TWO_VERSIONS} version={NEW} />)

    const earlier = screen.getByRole("group", { name: "Earlier versions" })
    expect(within(earlier).getByRole("link", { name: "In effect from December 23, 2026" }).getAttribute("href")).toBe("/terms/2026-12-23")
  })

  it("marks an earlier version as no longer in effect and points at the current one", () => {
    render(<LegalPage document={TWO_VERSIONS} version={OLD} />)

    expect(screen.getByText("In effect from December 23, 2026 until March 1, 2027. This version is no longer in effect.")).toBeDefined()
    expect(screen.getByRole("link", { name: "Read the current Terms of Service" }).getAttribute("href")).toBe("/terms")
  })

  it("ends with the contact address and the signed-out footer", () => {
    render(<LegalPage document={ONE_VERSION} version={OLD} />)

    expect(screen.getByRole("link", { name: "privacy@samwelomwenga.com" }).getAttribute("href")).toBe("mailto:privacy@samwelomwenga.com")
    const footer = screen.getByRole("navigation", { name: "Legal" })
    expect(within(footer).getAllByRole("link").map(link => link.getAttribute("href"))).toEqual(["/terms", "/privacy", "/delete-account"])
  })
})
