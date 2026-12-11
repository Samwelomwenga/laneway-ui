import type { AddTarget } from "@/types/people"
import { z } from "zod"

export function toAddTarget(value: string): AddTarget {
  const trimmed = value.trim()
  return trimmed.indexOf("@", 1) > 0
    ? { email: trimmed }
    : {
        username: trimmed.replace(/^@/, ""),
      }
}

const email = z.email()

export const addTargetField = z
  .string()
  .trim()
  .min(1, { error: "Enter a username or an email." })
  .refine((value) => {
    const target = toAddTarget(value)
    return !("email" in target) || email.safeParse(target.email).success
  }, { error: "Enter an email address like sam@example.com." })
