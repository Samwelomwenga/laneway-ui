"use client"

import type { BoardSearch } from "@/lib/api/boards"
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs"

export const ARCHIVE_FILTERS = ["Exclude", "Only", "Include"] as const

export const BOARD_VISIBILITIES = ["Private", "Workspace", "Public"] as const

const boardFilterParsers = {
  searchTerm: parseAsString.withDefault(""),
  archived: parseAsStringLiteral(ARCHIVE_FILTERS).withDefault("Exclude"),
  visibility: parseAsStringLiteral(BOARD_VISIBILITIES),
}

/** Home's board filters, kept in the URL. Defaults stay out of the URL and out of the query key. */
export function useBoardFilters() {
  const [filters, setFilters] = useQueryStates(boardFilterParsers)
  const search: BoardSearch = {
    searchTerm: filters.searchTerm === ""
      ? undefined
      : filters.searchTerm,
    archived: filters.archived === "Exclude"
      ? undefined
      : filters.archived,
    visibility: filters.visibility ?? undefined,
  }
  const filtered = search.searchTerm !== undefined || search.archived !== undefined || search.visibility !== undefined
  return {
    filters,
    search,
    filtered,
    setFilters,
    clearFilters: async () => setFilters(null),
  }
}
