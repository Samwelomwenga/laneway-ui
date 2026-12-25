import type { CalendarDay } from "@/lib/card-fields"

type BulletList = readonly string[]

type LegalBlock = string | BulletList

type LegalSection = Readonly<{
  id: string
  heading: string
  blocks: readonly LegalBlock[]
}>

export type LegalVersion = Readonly<{
  effective: CalendarDay
  intro: readonly string[]
  sections: readonly LegalSection[]
}>

export type TermsVersion = LegalVersion & Readonly<{ whatChanged: readonly string[] }>

export type LegalDocument<V extends LegalVersion = LegalVersion> = Readonly<{
  title: string
  path: "/terms" | "/privacy"
  /** Newest first. */
  versions: readonly [V, ...V[]]
}>
