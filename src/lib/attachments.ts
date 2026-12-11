/** laneway-api's `AttachmentFileTypes.cs`. The API checks the bytes too, so this list only saves a doomed upload. */
const EXTENSIONS = [
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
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

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".")
  return dot === -1
    ? ""
    : name.slice(dot + 1).toLowerCase()
}

export function acceptAttribute(): string {
  return EXTENSIONS.map(extension => `.${extension}`).join(",")
}

export function checkFile(file: File): string | null {
  if (!allowed.has(extensionOf(file.name)))
    return `${file.name} isn't a type Laneway can attach.`
  if (file.size > MAX_ATTACHMENT_BYTES)
    return `${file.name} is over 10 MB.`
  return null
}
