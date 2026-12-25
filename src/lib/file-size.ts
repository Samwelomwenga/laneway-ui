import { KIB, MIB } from "@/lib/attachments"

export function fileSize(bytes: number): string {
  return bytes >= MIB
    ? `${(bytes / MIB).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / KIB))} KB`
}
