import { readdirSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { describe, expect, it } from "vitest"

const SRC = join(import.meta.dirname, "..")

function tsxFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true, recursive: true })
    .filter(entry => entry.isFile() && entry.name.endsWith(".tsx") && !entry.name.endsWith(".test.tsx"))
    .map(entry => join(entry.parentPath, entry.name))
}

function formTags(source: string): string[] {
  const tags: string[] = []
  for (let start = source.indexOf("<form"); start !== -1; start = source.indexOf("<form", start + 1)) {
    if (/\w/.test(source[start + "<form".length] ?? "")) {
      continue
    }
    let depth = 0
    let end = start
    for (; end < source.length; end++) {
      const char = source[end]
      if (char === "{") {
        depth++
      }
      else if (char === "}") {
        depth--
      }
      else if (char === ">" && depth === 0) {
        break
      }
    }
    tags.push(source.slice(start, end + 1))
  }
  return tags
}

const passwordForms = tsxFiles(SRC)
  .map(path => ({
    path: relative(SRC, path),
    source: readFileSync(path, "utf8"),
  }))
  .filter(({ source }) => source.includes("<PasswordField"))

describe("forms with a password field", () => {
  it("finds the password forms", () => {
    expect(passwordForms.map(file => file.path)).toContain("app/(public)/sign-in/sign-in-form.tsx")
  })

  it.each(passwordForms)("post their body in $path, so a submit before hydration keeps the password out of the URL", ({ source }) => {
    for (const tag of formTags(source)) {
      expect(tag).toContain(`method="post"`)
    }
  })

  it("reads a form tag past an arrow function in its props", () => {
    expect(formTags(`<form onSubmit={event => run(event)} method="post">`)).toEqual([`<form onSubmit={event => run(event)} method="post">`])
    expect(formTags(`<formatted /><form noValidate>`)).toEqual([`<form noValidate>`])
  })
})
