export type DataExportStatus = {
  lastCompletedAt: string | null
  startsLeft: number
  /** Set only when no starts are left. */
  nextStartAt: string | null
}
