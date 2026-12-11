const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "gif", "webp"] as const

/** laneway-api's `AttachmentFileTypes.cs`. The API checks the bytes too, so this list only saves a doomed upload. */
const EXTENSIONS = [
  ...IMAGE_EXTENSIONS,
  "pdf",
  "docx",
  "xlsx",
  "pptx",
  "odt",
  "ods",
  "odp",
  "zip",
  "doc",
  "xls",
  "ppt",
  "txt",
  "csv",
  "md",
] as const

export type AttachmentExtension = (typeof EXTENSIONS)[number]

export const ALREADY_DELETED = "That attachment was already deleted."

export const KIB = 1024

export const MIB = 1024 * KIB

export const MAX_ATTACHMENT_BYTES = 10 * MIB

/** The types laneway-api lets a card use as its cover. */
export const IMAGE_TYPES: ReadonlySet<string> = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
])

const allowed: ReadonlySet<string> = new Set(EXTENSIONS)

const images: ReadonlySet<string> = new Set(IMAGE_EXTENSIONS)

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".")
  return dot === -1
    ? ""
    : name.slice(dot + 1).toLowerCase()
}

function acceptOf(extensions: readonly string[]) {
  return extensions.map(extension => `.${extension}`).join(",")
}

export function acceptAttribute(): string {
  return acceptOf(EXTENSIONS)
}

export function coverAcceptAttribute(): string {
  return acceptOf(IMAGE_EXTENSIONS)
}

export function checkFile(file: File): string | null {
  if (!allowed.has(extensionOf(file.name)))
    return `${file.name} isn't a type Laneway can attach.`
  return checkSize(file)
}

function checkSize(file: File): string | null {
  return file.size > MAX_ATTACHMENT_BYTES
    ? `${file.name} is over 10 MB.`
    : null
}

export function checkCoverImage(file: File): string | null {
  if (!images.has(extensionOf(file.name)))
    return `${file.name} isn't a PNG, JPEG, GIF, or WebP.`
  return checkSize(file)
}
