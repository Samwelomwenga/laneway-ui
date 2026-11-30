import "@tanstack/react-query"

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: {
      lostChange?: (variables: never) => string
      endsSession?: true
      successToast?: string
      errorToast?: true
    }
  }
}
