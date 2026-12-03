"use client"

import { parseAsStringLiteral, useQueryState } from "nuqs"

const CREATE_TARGETS = ["workspace", "board"] as const

type CreateTarget = (typeof CREATE_TARGETS)[number]

export function useCreateParam() {
  const [create, setCreate] = useQueryState("create", parseAsStringLiteral(CREATE_TARGETS))
  return {
    create,
    open: (target: CreateTarget) => void setCreate(target, { history: "push" }),
    close: () => void setCreate(null),
  }
}
