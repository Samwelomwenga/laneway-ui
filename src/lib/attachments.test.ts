import { describe, expect, it } from "vitest"
import { acceptAttribute, checkCoverImage, checkFile, coverAcceptAttribute, MAX_ATTACHMENT_BYTES } from "@/lib/attachments"

function file(name: string, bytes = 10) {
  return new File([
    new Uint8Array(bytes),
  ], name)
}

describe("checkFile", () => {
  it("passes a file on the list at the size cap", () => {
    expect(checkFile(file("plan.pdf", MAX_ATTACHMENT_BYTES))).toBeNull()
  })

  it("refuses a file one byte over 10 MB", () => {
    expect(checkFile(file("video.mp4.zip", 10_485_761))).toBe("video.mp4.zip is over 10 MB.")
  })

  it.each([
    "photo.heic",
    "logo.svg",
    "notes",
    "archive.tar.gz",
  ])("refuses %s by its extension", (name) => {
    expect(checkFile(file(name))).toBe(`${name} isn't a type Laneway can attach.`)
  })

  it.each(["PHOTO.JPG", "Report.Docx", "data.CSV"])("matches %s whatever its case", (name) => {
    expect(checkFile(file(name))).toBeNull()
  })

  it("names the type before the size when both are wrong", () => {
    expect(checkFile(file("clip.mov", 20_000_000))).toBe("clip.mov isn't a type Laneway can attach.")
  })
})

describe("acceptAttribute", () => {
  it("lists every allowed extension", () => {
    expect(acceptAttribute()).toBe(".png,.jpg,.jpeg,.gif,.webp,.pdf,.docx,.xlsx,.pptx,.odt,.ods,.odp,.zip,.doc,.xls,.ppt,.txt,.csv,.md")
  })
})

describe("checkCoverImage", () => {
  it.each([
    "cover.png",
    "Photo.JPG",
    "photo.jpeg",
    "loop.gif",
    "shot.webp",
  ])("passes %s", (name) => {
    expect(checkCoverImage(file(name))).toBeNull()
  })

  it.each(["brief.pdf", "notes.txt", "logo.svg"])("refuses %s as a cover", (name) => {
    expect(checkCoverImage(file(name))).toBe(`${name} isn't a PNG, JPEG, GIF, or WebP.`)
  })

  it("refuses an image over 10 MB", () => {
    expect(checkCoverImage(file("huge.png", 10_485_761))).toBe("huge.png is over 10 MB.")
  })
})

describe("coverAcceptAttribute", () => {
  it("lists the image extensions only", () => {
    expect(coverAcceptAttribute()).toBe(".png,.jpg,.jpeg,.gif,.webp")
  })
})
