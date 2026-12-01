/** One entry in the `errors` list of a laneway-api reply. */
export type ApiFieldError = {
  field: string | null
  code: string
  message: string
}
