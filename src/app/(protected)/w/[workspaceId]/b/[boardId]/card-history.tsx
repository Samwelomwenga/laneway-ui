"use client"

import { createContext, use, useRef } from "react"

type CardHistory = {
  markOpenedFromBoard: (cardId: string) => void
  openedFromBoard: (cardId: string) => boolean
}

const CardHistoryContext = createContext<CardHistory | null>(null)

export function CardHistoryProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const openedRef = useRef<string>(undefined)
  const history: CardHistory = {
    markOpenedFromBoard: (cardId) => {
      openedRef.current = cardId
    },
    openedFromBoard: cardId => openedRef.current === cardId,
  }
  return <CardHistoryContext value={history}>{children}</CardHistoryContext>
}

export function useCardHistory(): CardHistory {
  const history = use(CardHistoryContext)
  if (!history)
    throw new Error("useCardHistory needs a CardHistoryProvider")
  return history
}
