import type { SidebarBoard } from "@/components/app-shell/boards-group"
import type { AbilityRule } from "@/types/api/membership"
import type { BoardCardData, BoardLabel, BoardListData, BoardMember, ChecklistData, Viewer } from "@/types/board"
import { withCheckItemCounts } from "@/lib/card-fields"

const LABELS = {
  copy: { id: "label-1", name: "Copy", color: "purple" },
  onboarding: { id: "label-2", name: "Onboarding", color: "lime" },
  sky: { id: "label-3", color: "sky" },
  yellow: { id: "label-4", color: "yellow" },
  black: { id: "label-5", color: "black" },
  accessibility: { id: "label-6", name: "Accessibility", color: "green" },
  red: { id: "label-7", color: "red" },
  design: { id: "label-8", name: "Design", color: "pink" },
  research: { id: "label-9", name: "Research", color: "blue" },
  orange: { id: "label-10", color: "orange" },
  later: { id: "label-11", name: "Later" },
} satisfies Record<string, BoardLabel>

export const FIXTURE_LABELS: BoardLabel[] = Object.values(LABELS)

type FixtureChecklist = { name: string, archived?: boolean, items: [name: string, checked: boolean][] }

const CHECKLISTS: Record<string, FixtureChecklist[]> = {
  "card-5": [
    {
      name: "Screens",
      items: [
        ["Board navigation", true],
        ["Card detail", true],
        ["Moving cards", false],
      ],
    },
    {
      name: "Panels",
      items: [
        ["Command palette", false],
        ["Members panel", false],
      ],
    },
    {
      name: "First pass",
      archived: true,
      items: [
        ["Static mockups", true],
        ["Click-through", false],
      ],
    },
  ],
  "card-10": [
    {
      name: "Tokens",
      items: [
        ["Dark tokens", true],
        ["Dark shadows", true],
      ],
    },
    {
      name: "Ship",
      items: [
        ["Theme switcher", true],
        ["Contrast pass", true],
      ],
    },
  ],
  "card-12": [
    {
      name: "Tints",
      items: [
        ["Light tints", true],
        ["Dark tints", true],
        ["Swatch edges", true],
      ],
    },
    {
      name: "Where they show",
      items: [
        ["List counts", false],
        ["Cover rings", false],
        ["Label picker swatches", false],
      ],
    },
    {
      name: "Empty for now",
      items: [],
    },
  ],
}

export const FIXTURE_CHECKLISTS: Record<string, ChecklistData[]> = Object.fromEntries(
  Object.entries(CHECKLISTS).map(([cardId, checklists]) => [
    cardId,
    checklists.map(({ name, archived = false, items }, listIndex) => {
      const id = `${cardId}-checklist-${listIndex + 1}`
      return {
        id,
        name,
        archived,
        items: items.map(([itemName, checked], index) => ({ id: `${id}-item-${index + 1}`, name: itemName, checked })),
      }
    }),
  ]),
)

function checklist(card: BoardCardData) {
  return withCheckItemCounts(card, FIXTURE_CHECKLISTS[card.id] ?? [])
}

export const FIXTURE_LISTS: BoardListData[] = [
  {
    id: "list-backlog",
    name: "Backlog",
    cards: [
      { id: "card-1", title: "Sketch the empty board" },
      {
        id: "card-2",
        title: "Write the onboarding copy",
        labels: [LABELS.copy, LABELS.onboarding],
        due: { date: "2026-11-18", overdue: true },
        comments: 4,
      },
      { id: "card-3", title: "Decide on the invite flow", hasDescription: true },
      { id: "card-4", title: "Pick the toast duration" },
      checklist({ id: "card-5", title: "List the keyboard shortcuts" }),
      { id: "card-6", title: "Draft the observer note strip" },
      {
        id: "card-7",
        title: "Review the label picker sketch",
        labels: [LABELS.sky],
      },
      { id: "card-8", title: "Collect phone board feedback", comments: 2 },
    ],
  },
  {
    id: "list-todo",
    name: "To do",
    color: "yellow",
    cards: [
      { id: "card-9", title: "Fix login" },
      checklist({
        id: "card-10",
        title: "Ship the dark theme",
        cover: { kind: "color", color: "yellow" },
        labels: [LABELS.yellow, LABELS.black],
      }),
      {
        id: "card-11",
        title: "Pick a cover photo for the launch post",
        cover: { kind: "image", attachmentId: "specimen-cover" },
        attachments: 2,
      },
    ],
  },
  {
    id: "list-doing",
    name: "In progress",
    color: "blue",
    cards: [
      checklist({
        id: "card-12",
        title: "Audit every label color for contrast in both themes",
        cover: { kind: "color", color: "black" },
        labels: [LABELS.accessibility, LABELS.red],
        due: { date: "2026-12-02" },
      }),
    ],
  },
  {
    id: "list-review",
    name: "Review",
    color: "black",
    cards: [],
  },
  {
    id: "list-done",
    name: "Done",
    color: "green",
    cards: [
      {
        id: "card-13",
        title: "Set up the theme tokens",
        due: { date: "2026-11-12", complete: true },
      },
      {
        id: "card-14",
        title: "Add the card face",
        labels: [LABELS.design],
      },
    ],
  },
]

export const FIXTURE_BOARD_ID = "board-fixture"

export const FIXTURE_BOARDS: SidebarBoard[] = [
  { id: FIXTURE_BOARD_ID, name: "Fixture board", href: "/specimen/board" },
  { id: "board-launch", name: "Launch plan", href: "/specimen/board" },
  { id: "board-research", name: "User research", href: "/specimen/board" },
]

const FIXTURE_VIEWER_ID = "user-amara"

const FIXTURE_OBSERVER_ID = "user-mei"

export type FixtureViewer = Viewer & { rules: AbilityRule[] }

const READ_ALL: AbilityRule = {
  action: ["read"],
  subject: [
    "Board",
    "List",
    "Card",
    "Label",
    "Checklist",
    "Attachment",
    "Comment",
    "Activity",
    "BoardMember",
  ],
}

const ADMIN_ONLY = "Only a board admin can do this. Ask one to do it for you."

const READ_ONLY_ROLE = "Observers only read this board. Ask a board admin to make you a normal member."

export const FIXTURE_ADMIN: FixtureViewer = {
  userId: FIXTURE_VIEWER_ID,
  role: "Admin",
  rules: [
    READ_ALL,
    {
      action: [
        "create",
        "update",
        "delete",
        "move",
        "archive",
      ],
      subject: ["List", "Card", "Checklist"],
    },
    {
      action: ["create", "update", "delete"],
      subject: [
        "Label",
        "Attachment",
        "Comment",
        "BoardMember",
      ],
    },
    {
      action: ["update", "delete", "move", "archive"],
      subject: ["Board"],
    },
    {
      action: ["update"],
      subject: ["BoardSettings"],
    },
    {
      action: ["read", "delete"],
      subject: ["Invite"],
    },
    {
      action: ["join"],
      subject: ["Board"],
      inverted: true,
      reason: ADMIN_ONLY,
    },
  ],
}

export const FIXTURE_OBSERVER: FixtureViewer = {
  userId: FIXTURE_OBSERVER_ID,
  role: "Observer",
  rules: [
    READ_ALL,
    {
      action: ["create"],
      subject: ["Comment"],
    },
    {
      action: ["update", "delete"],
      subject: ["Comment"],
      conditions: { createdBy: FIXTURE_OBSERVER_ID },
    },
    {
      action: ["delete"],
      subject: ["BoardMember"],
      conditions: { "user.id": FIXTURE_OBSERVER_ID },
    },
    {
      action: [
        "create",
        "update",
        "delete",
        "move",
        "archive",
      ],
      subject: ["List", "Card", "Checklist"],
      inverted: true,
      reason: READ_ONLY_ROLE,
    },
    {
      action: ["create", "update", "delete"],
      subject: ["Label", "Attachment"],
      inverted: true,
      reason: READ_ONLY_ROLE,
    },
    {
      action: ["create", "update"],
      subject: ["BoardMember"],
      inverted: true,
      reason: READ_ONLY_ROLE,
    },
    {
      action: ["delete"],
      subject: ["BoardMember"],
      conditions: {
        "user.id": { $ne: FIXTURE_OBSERVER_ID },
      },
      inverted: true,
      reason: READ_ONLY_ROLE,
    },
    {
      action: ["read", "delete"],
      subject: ["Invite"],
      inverted: true,
      reason: READ_ONLY_ROLE,
    },
    {
      action: ["update"],
      subject: ["Board"],
      inverted: true,
      reason: READ_ONLY_ROLE,
    },
    {
      action: ["delete", "move", "archive", "join"],
      subject: ["Board"],
      inverted: true,
      reason: ADMIN_ONLY,
    },
  ],
}

export const FIXTURE_MEMBERS: BoardMember[] = [
  {
    id: FIXTURE_VIEWER_ID,
    fullName: "Amara Okafor",
    username: "amara",
    role: "admin",
  },
  {
    id: "user-jonas",
    fullName: "Jonas Berg",
    username: "jonas",
    role: "normal",
  },
  {
    id: "user-priya",
    fullName: "Priya Natarajan",
    username: "priya",
    role: "normal",
  },
  {
    id: "user-leo",
    fullName: "Leo Martins",
    username: "leom",
    role: "normal",
    guest: true,
  },
  {
    id: FIXTURE_OBSERVER_ID,
    fullName: "Mei Tanaka",
    username: "mei",
    role: "observer",
  },
  {
    id: "user-tomas",
    fullName: "Tomás Rivera",
    username: "tomas",
    role: "observer",
    guest: true,
  },
]
