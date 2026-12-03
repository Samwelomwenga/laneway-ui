import type { CardCover } from "@/types/api/card"
import type { Color } from "@/types/api/color"
import type { Label } from "@/types/api/label"
import type { BoardCardData, BoardData, BoardLabel, BoardListData, CachedBoardView, CachedCard, CachedList, CardFaceData, Viewer } from "@/types/board"
import { calendarDayIn } from "@/lib/dates"

type Placed = { position: number, createdAt: string, id: string }

type Context = {
  userId: string
  timeZone: string
  now: Date
}

export function toBoardData(view: CachedBoardView, context: Context): BoardData {
  const labels = new Map(view.labels.map(label => [
    label.id,
    toLabel(label),
  ]))
  return {
    name: view.name,
    workspaceId: view.workspaceId,
    lists: inOrder(view.lists).map(list => toList(list, labels, context)),
    labels: [
      ...labels.values(),
    ],
    viewer: toViewer(view.viewer, context.userId),
  }
}

function inOrder<T extends Placed>(items: readonly T[]): T[] {
  return items.toSorted((a, b) =>
    a.position - b.position
    || Date.parse(a.createdAt) - Date.parse(b.createdAt)
    || a.id.localeCompare(b.id))
}

function toList(list: CachedList, labels: Map<string, BoardLabel>, context: Context): BoardListData {
  return {
    id: list.id,
    ...(list.pending && { pending: true }),
    name: list.name,
    ...(list.color && {
      color: toLabelColor(list.color),
    }),
    cards: inOrder(list.cards).map(card => toCard(card, labels, context)),
  }
}

function toCard(card: CachedCard, labels: Map<string, BoardLabel>, context: Context): BoardCardData {
  const cover = toCover(card.cover)
  const due = toDue(card, context)
  return {
    id: card.id,
    ...(card.pending && { pending: true }),
    title: card.title,
    ...(cover && { cover }),
    labels: card.labelIds.flatMap((id) => {
      const label = labels.get(id)
      return label
        ? [label]
        : []
    }),
    ...(due && { due }),
    checkItemCount: card.checkItemCount,
    checkedItemCount: card.checkedItemCount,
    hasDescription: card.hasDescription,
    comments: card.commentCount,
    attachments: card.attachmentCount,
  }
}

function toDue({ dueDate, isDueComplete }: CachedCard, { timeZone, now }: Context): CardFaceData["due"] {
  if (dueDate === null)
    return undefined
  const date = calendarDayIn(dueDate, timeZone)
  return {
    date,
    complete: isDueComplete,
    overdue: !isDueComplete && date < calendarDayIn(now, timeZone),
  }
}

/** An image cover needs the session cookie and a redirect, which `next/image` can't follow, so it shows as no cover. */
function toCover(cover: CardCover | null): CardFaceData["cover"] {
  return cover?.color
    ? {
        kind: "color",
        color: toLabelColor(cover.color),
      }
    : undefined
}

function toLabel({ id, name, color }: Label): BoardLabel {
  if (color === null)
    return { id, name }
  return name === ""
    ? {
        id,
        color: toLabelColor(color),
      }
    : {
        id,
        name,
        color: toLabelColor(color),
      }
}

function toLabelColor(color: Color) {
  return color.toLowerCase() as Lowercase<Color>
}

function toViewer(viewer: CachedBoardView["viewer"], userId: string): Viewer {
  return {
    userId,
    role: viewer.role.toLowerCase() as Viewer["role"],
    commenting: viewer.commenting.toLowerCase() as Viewer["commenting"],
    addingMembers: viewer.addingMembers.toLowerCase() as Viewer["addingMembers"],
  }
}
