import type { AppAbility } from "@/lib/abilities"
import type { ActivityActor, ActivityEntry } from "@/types/api/activity"
import type { BoardMember } from "@/types/api/membership"
import type { ActivityPages, ConversationAuthor, ConversationEntry } from "@/types/conversation"
import { subject } from "@casl/ability"
import { actorName, sentence } from "@/lib/activity/sentence"

const PENDING_PREFIX = "pending:"

export function pendingCommentId(): string {
  return `${PENDING_PREFIX}${crypto.randomUUID()}`
}

function toAuthor(actor: ActivityActor, pictures: ReadonlyMap<string, string>): ConversationAuthor {
  const pictureUrl = pictures.get(actor.id)
  return {
    id: actor.id,
    fullName: actorName(actor),
    ...(pictureUrl !== undefined && { pictureUrl }),
  }
}

function toEntry(entry: ActivityEntry, pictures: ReadonlyMap<string, string>, ability: AppAbility | undefined): ConversationEntry {
  const { id, data, createdAt, text, updatedAt } = entry
  const author = toAuthor(data.actor, pictures)
  if (text !== null) {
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
    }
  }
  return {
    kind: "activity",
    id,
    author,
    createdAt,
    lines: sentence(entry, "card").lines,
  }
}

export function toConversation({ pages: newestFirst }: ActivityPages, members: readonly BoardMember[], ability: AppAbility | undefined): ConversationEntry[] {
  const pictures = new Map(members.flatMap(({ user }) => user.profilePictureUrl === null
    ? []
    : [
        [user.id, user.profilePictureUrl] as const,
      ]))
  return newestFirst
    .flatMap(page => page.data)
    .map(entry => toEntry(entry, pictures, ability))
    .toReversed()
}
