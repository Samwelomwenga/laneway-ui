export type Pagination = {
  pageNumber: number
  pageSize: number
  totalCount: number
  totalPages: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

export type PagedResponse<T> = {
  data: T[]
  pagination: Pagination
}
