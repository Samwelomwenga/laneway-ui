import { useEffect, useLayoutEffect, useRef } from "react"

const BOTTOM_SLACK_PX = 24

const OWN_VIEWPORT = "[data-slot=scroll-area-viewport]"

type Anchor = { id: string, offset: number }

function scrollerOf(node: HTMLElement): HTMLElement | undefined {
  for (let parent = node.parentElement; parent; parent = parent.parentElement) {
    const { overflowY } = getComputedStyle(parent)
    if ((overflowY === "auto" || overflowY === "scroll") && parent.scrollHeight > parent.clientHeight)
      return parent
  }
  return undefined
}

function isAtBottom(scroller: Element): boolean {
  return scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= BOTTOM_SLACK_PX
}

function transformScaleOf(node: HTMLElement): number {
  return node.getBoundingClientRect().height / node.offsetHeight || 1
}

function untransformedOffsetIn(scroller: HTMLElement, node: Element): number {
  return (node.getBoundingClientRect().top - scroller.getBoundingClientRect().top) / transformScaleOf(scroller)
}

function entriesInView(list: HTMLElement, scroller: HTMLElement): Anchor[] {
  const { top, bottom } = scroller.getBoundingClientRect()
  return [...list.children].flatMap((node) => {
    const id = node instanceof HTMLElement
      ? node.dataset.entryId
      : undefined
    const box = node.getBoundingClientRect()
    return id !== undefined && box.bottom > top && box.top < bottom
      ? [
          {
            id,
            offset: untransformedOffsetIn(scroller, node),
          },
        ]
      : []
  })
}

function survivingAnchor(list: HTMLElement, anchors: readonly Anchor[]) {
  for (const anchor of anchors) {
    const node = list.querySelector(`[data-entry-id="${CSS.escape(anchor.id)}"]`)
    if (node)
      return { anchor, node }
  }
  return undefined
}

export function useConversationScroll(oldestId: string | undefined, newestId: string | undefined) {
  const listRef = useRef<HTMLOListElement>(null)
  const atBottomRef = useRef(true)
  const anchorsRef = useRef<Anchor[]>([])
  const newestRef = useRef<string>(undefined)

  useEffect(() => {
    function onScroll(event: Event) {
      const list = listRef.current
      const scroller = event.target
      if (!list || !(scroller instanceof HTMLElement) || !scroller.contains(list))
        return
      atBottomRef.current = isAtBottom(scroller)
      anchorsRef.current = entriesInView(list, scroller)
    }
    document.addEventListener("scroll", onScroll, { capture: true, passive: true })
    return () => document.removeEventListener("scroll", onScroll, { capture: true })
  }, [])

  useLayoutEffect(() => {
    const list = listRef.current
    const scroller = list && scrollerOf(list)
    const firstLoad = newestRef.current === undefined
    const newEntry = newestId !== newestRef.current
    newestRef.current = newestId
    if (!list || !scroller)
      return

    const surviving = survivingAnchor(list, anchorsRef.current)
    if (surviving)
      scroller.scrollTop += untransformedOffsetIn(scroller, surviving.node) - surviving.anchor.offset

    const ownColumn = scroller.matches(OWN_VIEWPORT)
    if (newEntry && (firstLoad ? ownColumn : atBottomRef.current))
      scroller.scrollTop = scroller.scrollHeight

    atBottomRef.current = isAtBottom(scroller)
    anchorsRef.current = entriesInView(list, scroller)
  }, [oldestId, newestId])

  return listRef
}
