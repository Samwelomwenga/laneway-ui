import type { ActivityActor } from "@/types/api/activity"
import type { BoardMember } from "@/types/api/membership"
import type { ActivityPages, ConversationAuthor, ConversationComment } from "@/types/conversation"
import { fullName } from "@/lib/api/profile"

function actorName(actor: ActivityActor): string {
  return fullName(actor) || actor.username
}

function toAuthor(actor: ActivityActor, pictures: ReadonlyMap<string, string>): ConversationAuthor {
  const pictureUrl = pictures.get(actor.id)
  return {
    id: actor.id,
    fullName: actorName(actor),
    ...(pictureUrl !== undefined && { pictureUrl }),
  }
}

export function toComments({ pages: newestFirst }: ActivityPages, members: readonly BoardMember[]): ConversationComment[] {
  const pictures = new Map(members.flatMap(({ user }) => user.profilePictureUrl === null
    ? []
    : [
        [user.id, user.profilePictureUrl] as const,
      ]))
  return newestFirst
    .flatMap(page => page.data)
    .flatMap(({ id, data, createdAt, text, updatedAt }) => text === null
      ? []
      : [
          {
            id,
            author: toAuthor(data.actor, pictures),
            createdAt,
            text,
            edited: updatedAt !== null,
          },
        ])
    .toReversed()
}
