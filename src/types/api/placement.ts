/** laneway-api also takes `before`, but never send it. With `after` it fails with `notAdjacent` once anyone else touches the gap. */
export type Anchor
  = | { position: "top", after?: never }
    | { position?: never, after: string }
    | { position?: never, after?: never }
