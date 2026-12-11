import type { ActivityActor, ActivityData, ActivityEntry, ActivityType } from "@/types/api/activity"
import type { Color } from "@/types/api/color"
import type { BoardRole } from "@/types/api/membership"
import type { Sentence, SentenceLine, SentencePart, SentenceScope } from "@/types/conversation"
import { fullName } from "@/lib/api/profile"
import { ROLES } from "@/lib/members"

type Context = { scope: SentenceScope }

type Describe<T extends ActivityType> = (data: ActivityData[T], context: Context) => SentenceLine[]

type Sentences = { [T in ActivityType]: Describe<T> }

const A_CHANGE: SentenceLine[] = [
  ["made a change"],
]

export function actorName(actor: ActivityActor): string {
  return fullName(actor) || actor.username
}

function selfOr(own: SentenceScope, name: string, { scope }: Context): SentencePart {
  return scope === own
    ? `this ${own}`
    : { name }
}

function cardPart({ title }: { title: string }, context: Context) {
  return selfOr("card", title, context)
}

function boardPart({ name }: { name: string }, context: Context) {
  return selfOr("board", name, context)
}

function workspacePart({ name }: { name: string }, context: Context) {
  return selfOr("workspace", name, context)
}

type MemberPlace = { workspace: { name: string }, board?: { name: string } }

function placePart({ workspace, board }: MemberPlace, context: Context): SentencePart {
  return board === undefined
    ? workspacePart(workspace, context)
    : boardPart(board, context)
}

const BOARD_ROLE_PHRASES: Record<BoardRole, string> = {
  Admin: ROLES.admin.phrase,
  Normal: ROLES.normal.phrase,
  Observer: ROLES.observer.phrase,
}

const WORKSPACE_ROLE_PHRASES = { Admin: "a workspace admin", Normal: "a workspace member" } as const

function rolePhrase(role: BoardRole | keyof typeof WORKSPACE_ROLE_PHRASES, { board }: MemberPlace): string {
  return board === undefined && role !== "Observer"
    ? WORKSPACE_ROLE_PHRASES[role]
    : BOARD_ROLE_PHRASES[role]
}

function named({ name }: { name: string }): SentencePart {
  return { name }
}

function withArticle(word: string) {
  return /^[aeiou]/i.test(word)
    ? `an ${word}`
    : `a ${word}`
}

function colorWord(color: Color) {
  return color.toLowerCase()
}

type LabelRef = { name: string, color?: Color }

function labelPhrase({ name, color }: LabelRef): SentenceLine {
  if (name !== "") {
    return [
      "the ",
      { name },
      " label",
    ]
  }
  const words = color === undefined
    ? ["label"]
    : [
        colorWord(color),
        "label",
      ]
  return [
    withArticle(words.join(" ")),
  ]
}

function labelPart({ name, color }: LabelRef): SentencePart {
  if (name !== "" || color === undefined)
    return { name }
  return {
    name: colorWord(color),
  }
}

function quoted(text: string) {
  return `"${text}"`
}

function changes(...lines: (SentenceLine | false)[]): SentenceLine[] {
  return lines.filter(line => line !== false)
}

function renamed(oldName: string | undefined, line: (quotedOld: string) => SentenceLine): SentenceLine | false {
  return oldName !== undefined && line(quoted(oldName))
}

function renamedOrRecolored(kind: "list" | "label", part: SentencePart, old: { name?: string, color?: Color | null }): SentenceLine[] {
  return changes(
    renamed(old.name, from => [`renamed the ${kind} ${from} to `, part]),
    "color" in old && ["changed the color of ", part],
  )
}

function cardChanges(old: ActivityData["UpdateCard"]["old"], card: SentencePart): SentenceLine[] {
  return changes(
    renamed(old.title, from => ["renamed ", card, ` from ${from}`]),
    "description" in old && ["edited the description of ", card],
    "dueDate" in old && (old.dueDate === null
      ? ["added a due date to ", card]
      : ["changed the due date of ", card]),
    "startDate" in old && (old.startDate === null
      ? ["added a start date to ", card]
      : ["changed the start date of ", card]),
    "dueReminderMinutes" in old && ["changed the reminder on ", card],
    "isDueComplete" in old && (old.isDueComplete === false
      ? ["marked ", card, " complete"]
      : ["marked ", card, " incomplete"]),
    "labels" in old && ["changed the labels on ", card],
  )
}

const SENTENCES: Sentences = {
  Comment: ({ card }, context) => [
    [
      "commented on ",
      cardPart(card, context),
    ],
  ],
  CreateCard: ({ card, list }, context) => [
    [
      "added ",
      cardPart(card, context),
      " to ",
      named(list),
    ],
  ],
  UpdateCard: ({ card, old }, context) => cardChanges(old, cardPart(card, context)),
  ArchiveCard: ({ card }, context) => [
    [
      "archived ",
      cardPart(card, context),
    ],
  ],
  RestoreCard: ({ card }, context) => [
    [
      "restored ",
      cardPart(card, context),
    ],
  ],
  DeleteCard: ({ card }, context) => [
    [
      "deleted ",
      cardPart(card, context),
    ],
  ],
  MoveCard: ({ card, list, board, from }, context) => {
    if (from === undefined) {
      return [
        [
          "moved ",
          cardPart(card, context),
        ],
      ]
    }
    if (from.board !== undefined) {
      return [
        [
          "moved ",
          cardPart(card, context),
          " from ",
          named(from.board),
          " to ",
          boardPart(board, context),
        ],
      ]
    }
    return [
      [
        "moved ",
        cardPart(card, context),
        " from ",
        named(from.list),
        " to ",
        named(list),
      ],
    ]
  },
  CopyCard: ({ card, source }, context) => [
    [
      "copied ",
      cardPart(card, context),
      ` from ${quoted(source.title)}`,
    ],
  ],
  AddLabelToCard: ({ card, label }, context) => [
    [
      "added ",
      ...labelPhrase(label),
      " to ",
      cardPart(card, context),
    ],
  ],
  RemoveLabelFromCard: ({ card, label }, context) => [
    [
      "removed ",
      ...labelPhrase(label),
      " from ",
      cardPart(card, context),
    ],
  ],
  UpdateCardCover: ({ card, cover }, context) => {
    if (cover?.attachment !== undefined) {
      return [
        [
          "set an image cover on ",
          cardPart(card, context),
        ],
      ]
    }
    if (cover?.color !== undefined) {
      return [
        [
          `set ${withArticle(colorWord(cover.color))} cover on `,
          cardPart(card, context),
        ],
      ]
    }
    return [
      [
        "removed the cover from ",
        cardPart(card, context),
      ],
    ]
  },
  CreateChecklist: ({ card, checklist }, context) => [
    [
      "added the checklist ",
      named(checklist),
      " on ",
      cardPart(card, context),
    ],
  ],
  DeleteChecklist: ({ card, checklist }, context) => [
    [
      "deleted the checklist ",
      named(checklist),
      " on ",
      cardPart(card, context),
    ],
  ],
  UpdateChecklist: ({ checklist, old }) => changes(renamed(old.name, from => [
    `renamed the checklist ${from} to `,
    named(checklist),
  ])),
  MoveChecklist: ({ card }, context) => [
    [
      "reordered the checklists on ",
      cardPart(card, context),
    ],
  ],
  ArchiveChecklist: ({ checklist }) => [
    [
      "archived the checklist ",
      named(checklist),
    ],
  ],
  RestoreChecklist: ({ checklist }) => [
    [
      "restored the checklist ",
      named(checklist),
    ],
  ],
  CreateCheckItem: ({ checklist, checkItem }) => [
    [
      "added ",
      named(checkItem),
      " to ",
      named(checklist),
    ],
  ],
  DeleteCheckItem: ({ checklist, checkItem }) => [
    [
      "deleted ",
      named(checkItem),
      " from ",
      named(checklist),
    ],
  ],
  UpdateCheckItem: ({ checklist, checkItem, old }) => changes(renamed(old.name, from => [
    `renamed ${from} to `,
    named(checkItem),
    " in ",
    named(checklist),
  ])),
  MoveCheckItem: ({ checklist, checkItem, from }) => from === undefined
    ? [
        [
          "moved ",
          named(checkItem),
          " in ",
          named(checklist),
        ],
      ]
    : [
        [
          "moved ",
          named(checkItem),
          " from ",
          named(from.checklist),
          " to ",
          named(checklist),
        ],
      ],
  CheckCheckItem: ({ checkItem }) => [
    [
      "completed ",
      named(checkItem),
    ],
  ],
  UncheckCheckItem: ({ checkItem }) => [
    [
      "marked ",
      named(checkItem),
      " incomplete",
    ],
  ],
  AddAttachment: ({ card, attachment }, context) => [
    [
      "attached ",
      named(attachment),
      " to ",
      cardPart(card, context),
    ],
  ],
  DeleteAttachment: ({ attachment }) => [
    [
      "deleted the attachment ",
      named(attachment),
    ],
  ],
  UpdateAttachment: ({ attachment, old }) => changes(renamed(old.name, from => [
    `renamed the attachment ${from} to `,
    named(attachment),
  ])),
  CreateList: ({ list }) => [
    [
      "added the list ",
      named(list),
    ],
  ],
  UpdateList: ({ list, old }) => renamedOrRecolored("list", named(list), old),
  ArchiveList: ({ list }) => [
    [
      "archived the list ",
      named(list),
    ],
  ],
  RestoreList: ({ list }) => [
    [
      "restored the list ",
      named(list),
    ],
  ],
  DeleteList: ({ list }) => [
    [
      "deleted the list ",
      named(list),
    ],
  ],
  MoveList: ({ list, from }) => from === undefined
    ? [
        [
          "moved the list ",
          named(list),
        ],
      ]
    : [
        [
          "moved the list ",
          named(list),
          " from ",
          named(from.board),
        ],
      ],
  CopyList: ({ list, source }) => [
    [
      `copied the list ${quoted(source.name)} as `,
      named(list),
    ],
  ],
  CreateLabel: ({ label }) => [
    [
      "created the label ",
      labelPart(label),
    ],
  ],
  DeleteLabel: ({ label }) => [
    [
      "deleted the label ",
      labelPart(label),
    ],
  ],
  UpdateLabel: ({ label, old }) => renamedOrRecolored("label", labelPart(label), old),
  CreateBoard: ({ board }, context) => [
    [
      "created ",
      boardPart(board, context),
    ],
  ],
  UpdateBoard: ({ board, old }, context) => changes(
    renamed(old.name, from => [
      `renamed the board ${from} to `,
      boardPart(board, context),
    ]),
    "description" in old && [
      "edited the description of ",
      boardPart(board, context),
    ],
  ),
  UpdateBoardSettings: ({ board, old }, context) => changes(
    "commenting" in old && ["changed who can comment"],
    "addingMembers" in old && ["changed who can add members"],
    "selfJoin" in old && ["changed whether people can join on their own"],
    "visibility" in old && [
      "changed the visibility of ",
      boardPart(board, context),
    ],
  ),
  ArchiveBoard: ({ board }, context) => [
    [
      "archived ",
      boardPart(board, context),
    ],
  ],
  RestoreBoard: ({ board }, context) => [
    [
      "restored ",
      boardPart(board, context),
    ],
  ],
  DeleteBoard: ({ board }, context) => [
    [
      "deleted ",
      boardPart(board, context),
    ],
  ],
  MoveBoard: ({ board, workspace, from }, context) => [
    [
      "moved ",
      boardPart(board, context),
      " from ",
      named(from.workspace),
      " to ",
      workspacePart(workspace, context),
    ],
  ],
  CopyBoard: ({ board, source }, context) => [
    [
      `copied ${quoted(source.name)} as `,
      boardPart(board, context),
    ],
  ],
  CreateWorkspace: ({ workspace }, context) => [
    [
      "created ",
      workspacePart(workspace, context),
    ],
  ],
  DeleteWorkspace: ({ workspace }, context) => [
    [
      "deleted ",
      workspacePart(workspace, context),
    ],
  ],
  UpdateWorkspace: ({ workspace, old }, context) => changes(
    renamed(old.name, from => [
      `renamed the workspace ${from} to `,
      workspacePart(workspace, context),
    ]),
    "description" in old && [
      "edited the description of ",
      workspacePart(workspace, context),
    ],
    "visibility" in old && [
      "changed the visibility of ",
      workspacePart(workspace, context),
    ],
  ),
  AddMember: ({ actor, member, role, ...place }, context) => member.id === actor.id
    ? [
        [
          "joined ",
          placePart(place, context),
          ` as ${rolePhrase(role, place)}`,
        ],
      ]
    : [
        [
          "added ",
          {
            name: actorName(member),
          },
          " to ",
          placePart(place, context),
          ` as ${rolePhrase(role, place)}`,
        ],
      ],
  RemoveMember: ({ actor, member, ...place }, context) => member.id === actor.id
    ? [
        [
          "left ",
          placePart(place, context),
        ],
      ]
    : [
        [
          "removed ",
          {
            name: actorName(member),
          },
          " from ",
          placePart(place, context),
        ],
      ],
  ChangeMemberRole: ({ member, role, ...place }, context) => [
    [
      "made ",
      {
        name: actorName(member),
      },
      ` ${rolePhrase(role.new, place)} on `,
      placePart(place, context),
    ],
  ],
}

function isKnown(type: string): type is ActivityType {
  return Object.hasOwn(SENTENCES, type)
}

export function sentence({ type, data }: ActivityEntry, scope: SentenceScope): Sentence {
  const actor = actorName(data.actor)
  if (!isKnown(type))
    return { actor, lines: A_CHANGE }
  const describe = SENTENCES[type] as Describe<ActivityType>
  const lines = describe(data as ActivityData[ActivityType], { scope })
  return {
    actor,
    lines: lines.length === 0
      ? A_CHANGE
      : lines,
  }
}
