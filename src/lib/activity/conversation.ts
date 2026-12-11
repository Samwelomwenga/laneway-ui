import type { AppAbility } from "@/lib/abilities"
import type { ActivityActor, ActivityEntry } from "@/types/api/activity"
import type { BoardMember } from "@/types/api/membership"
import type { ActivityPages, ConversationAuthor, ConversationEntry, SentenceScope } from "@/types/conversation"
import { subject } from "@casl/ability"
import { actorName, sentence } from "@/lib/activity/sentence"

const PENDING_PREFIX = "pending:"

export function pendingCommentId(): string {
  return `${PENDING_PREFIX}${crypto.randomUUID()}`
}

type Pictures = ReadonlyMap<string, string>

function picturesOf(members: readonly BoardMember[]): Pictures {
  return new Map(members.flatMap(({ user }) => user.profilePictureUrl === null
    ? []
    : [
        [user.id, user.profilePictureUrl] as const,
      ]))
}

function toAuthor(actor: ActivityActor, pictures: Pictures): ConversationAuthor {
  const pictureUrl = pictures.get(actor.id)
  return {
    id: actor.id,
    fullName: actorName(actor),
    ...(pictureUrl !== undefined && { pictureUrl }),
  }
}

type Reading = { pictures: Pictures, scope: SentenceScope, ability?: AppAbility }

function toEntry(entry: ActivityEntry, { pictures, scope, ability }: Reading): ConversationEntry {
  const { id, data, createdAt, text, updatedAt } = entry
  const author = toAuthor(data.actor, pictures)
  if (text === null || scope === "workspace") {
    return {
      kind: "activity",
      id,
      author,
      createdAt,
      lines: sentence(entry, scope).lines,
    }
  }
  const pending = id.startsWith(PENDING_PREFIX)
  const wire = subject("Comment", { ...entry })
  return {
    kind: "comment",
    id,
    author,
    createdAt,
    text,
    edited: updatedAt !== null,
    pending,
    editable: !pending && ability?.can("update", wire) === true,
    deletable: !pending && ability?.can("delete", wire) === true,
    ...(scope !== "card" && "card" in data && { cardTitle: data.card.title }),
  }
}

/** A card's conversation reads oldest first, with Edit and Delete where the board's ability allows. */
export function toConversation({ pages }: ActivityPages, members: readonly BoardMember[], ability: AppAbility | undefined): ConversationEntry[] {
  const reading: Reading = {
    pictures: picturesOf(members),
    scope: "card",
    ...(ability && { ability }),
  }
  return pages
    .flatMap(page => page.data)
    .map(entry => toEntry(entry, reading))
    .toReversed()
}

/** Board and workspace feeds read newest first, and their comments stay read-only. */
export function toFeed({ pages }: ActivityPages, members: readonly BoardMember[], scope: Exclude<SentenceScope, "card">): ConversationEntry[] {
  const reading: Reading = {
    pictures: picturesOf(members),
    scope,
  }
  return pages
    .flatMap(page => page.data)
    .map(entry => toEntry(entry, reading))
}
