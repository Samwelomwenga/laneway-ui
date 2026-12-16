export const REPORT_SOURCES = ["route-boundary", "global-boundary", "api"] as const

export type ReportSource = (typeof REPORT_SOURCES)[number]
