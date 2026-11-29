import { Notice } from "@/components/auth/notice"

export function FormOutcome({ notice }: Readonly<{ notice: string | null }>) {
  return notice !== null && <Notice tone="error" className="mt-section-gap max-w-120">{notice}</Notice>
}
