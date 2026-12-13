import type { ActivityEntry } from "@/types/api/activity"
import type { Sentence, SentenceScope } from "@/types/conversation"
import { describe, expect, it } from "vitest"
import { sentence } from "@/lib/activity/sentence"

const actor = {
  id: "u1",
  username: "ana",
  firstName: "Ana",
  lastName: "Silva",
}
const workspace = { id: "w1", name: "Product" }
const board = { id: "b1", name: "Roadmap" }
const list = { id: "l1", name: "Doing" }
const card = { id: "c1", title: "Fix login" }
const onCard = { actor, workspace, board, list, card }

function entry(type: string, data: object): ActivityEntry {
  return {
    id: "a1",
    type,
    data: { actor, ...data },
    createdAt: "2026-12-01T10:00:00Z",
    createdBy: actor.id,
    workspaceId: workspace.id,
    boardId: board.id,
    listId: list.id,
    cardId: card.id,
    fromWorkspaceId: null,
    fromBoardId: null,
    fromListId: null,
    text: null,
    updatedAt: null,
  }
}

function read({ lines }: Sentence) {
  return lines.map(parts => parts.map(part => typeof part === "string"
    ? part
    : part.name).join(""))
}

describe("sentence", () => {
  it("names the card a CreateCard adds and the list it went to", () => {
    expect(read(sentence(entry("CreateCard", onCard), "board"))).toEqual(["added Fix login to Doing"])
  })

  it("calls the card this card in card scope", () => {
    expect(read(sentence(entry("CreateCard", onCard), "card"))).toEqual(["added this card to Doing"])
  })

  it.each([
    [
      "UpdateCard",
      {
        old: { title: "Fix logn" },
      },
      "renamed this card from \"Fix logn\"",
    ],
    [
      "UpdateCard",
      {
        old: { description: "Old text" },
      },
      "edited the description of this card",
    ],
    [
      "UpdateCard",
      {
        old: { dueDate: null },
      },
      "added a due date to this card",
    ],
    [
      "UpdateCard",
      {
        old: { dueDate: "2026-12-01T00:00:00Z" },
      },
      "changed the due date of this card",
    ],
    [
      "UpdateCard",
      {
        old: { startDate: null },
      },
      "added a start date to this card",
    ],
    [
      "UpdateCard",
      {
        old: { startDate: "2026-12-01T00:00:00Z" },
      },
      "changed the start date of this card",
    ],
    [
      "UpdateCard",
      {
        old: { dueReminderMinutes: 60 },
      },
      "changed the reminder on this card",
    ],
    [
      "UpdateCard",
      {
        old: { isDueComplete: false },
      },
      "marked this card complete",
    ],
    [
      "UpdateCard",
      {
        old: { isDueComplete: true },
      },
      "marked this card incomplete",
    ],
    [
      "UpdateCard",
      {
        old: { labels: [] },
      },
      "changed the labels on this card",
    ],
    ["ArchiveCard", {}, "archived this card"],
    ["RestoreCard", {}, "restored this card"],
    ["DeleteCard", {}, "deleted this card"],
    [
      "MoveCard",
      {
        from: {
          list: { id: "l0", name: "To do" },
        },
      },
      "moved this card from To do to Doing",
    ],
    [
      "MoveCard",
      {
        from: {
          board: { id: "b0", name: "Backlog" },
          list: { id: "l0", name: "To do" },
        },
      },
      "moved this card from Backlog to Roadmap",
    ],
    ["MoveCard", {}, "moved this card"],
    [
      "CopyCard",
      {
        source: { id: "c0", title: "Fix signup" },
      },
      "copied this card from \"Fix signup\"",
    ],
    [
      "AddLabelToCard",
      {
        label: { id: "la1", name: "Bug", color: "Red" },
      },
      "added the Bug label to this card",
    ],
    [
      "RemoveLabelFromCard",
      {
        label: { id: "la1", name: "Bug", color: "Red" },
      },
      "removed the Bug label from this card",
    ],
    [
      "UpdateCardCover",
      {
        cover: {
          attachment: { id: "at1", name: "shot.png", kind: "File" },
        },
      },
      "set an image cover on this card",
    ],
    [
      "UpdateCardCover",
      {
        cover: { color: "Yellow" },
      },
      "set a yellow cover on this card",
    ],
    [
      "UpdateCardCover",
      {
        cover: { color: "Orange" },
      },
      "set an orange cover on this card",
    ],
    ["UpdateCardCover", {}, "removed the cover from this card"],
    [
      "AddAttachment",
      {
        attachment: { id: "at1", name: "spec.pdf", kind: "File" },
      },
      "attached spec.pdf to this card",
    ],
    [
      "DeleteAttachment",
      {
        attachment: { id: "at1", name: "spec.pdf", kind: "File" },
      },
      "deleted the attachment spec.pdf",
    ],
    [
      "UpdateAttachment",
      {
        attachment: { id: "at1", name: "spec.pdf", kind: "File" },
        old: { name: "draft.pdf" },
      },
      "renamed the attachment \"draft.pdf\" to spec.pdf",
    ],
  ])("reads %s %j in card scope", (type, data, expected) => {
    expect(read(sentence(entry(type, {
      ...onCard,
      ...data,
    }), "card"))).toEqual([expected])
  })

  it.each([
    [
      "UpdateCard",
      {
        old: { title: "Fix logn" },
      },
      "renamed Fix login from \"Fix logn\"",
    ],
    [
      "MoveCard",
      {
        from: {
          list: { id: "l0", name: "To do" },
        },
      },
      "moved Fix login from To do to Doing",
    ],
    [
      "MoveCard",
      {
        from: {
          board: { id: "b0", name: "Backlog" },
          list: { id: "l0", name: "To do" },
        },
      },
      "moved Fix login from Backlog to this board",
    ],
    [
      "AddLabelToCard",
      {
        label: { id: "la1", name: "Bug", color: "Red" },
      },
      "added the Bug label to Fix login",
    ],
  ])("reads %s %j in board scope", (type, data, expected) => {
    expect(read(sentence(entry(type, {
      ...onCard,
      ...data,
    }), "board"))).toEqual([expected])
  })

  const checklist = { id: "cl1", name: "Launch" }
  const checkItem = { id: "ci1", name: "Write docs" }
  const label = { id: "la1", name: "Bug", color: "Red" }

  it.each([
    [
      "CreateChecklist",
      { checklist },
      "added the checklist Launch on this card",
    ],
    [
      "DeleteChecklist",
      { checklist },
      "deleted the checklist Launch on this card",
    ],
    [
      "UpdateChecklist",
      {
        checklist,
        old: { name: "Lanch" },
      },
      "renamed the checklist \"Lanch\" to Launch",
    ],
    [
      "MoveChecklist",
      { checklist },
      "reordered the checklists on this card",
    ],
    [
      "ArchiveChecklist",
      { checklist },
      "archived the checklist Launch",
    ],
    [
      "RestoreChecklist",
      { checklist },
      "restored the checklist Launch",
    ],
    [
      "CreateCheckItem",
      { checklist, checkItem },
      "added Write docs to Launch",
    ],
    [
      "DeleteCheckItem",
      { checklist, checkItem },
      "deleted Write docs from Launch",
    ],
    [
      "UpdateCheckItem",
      {
        checklist,
        checkItem,
        old: { name: "Write doc" },
      },
      "renamed \"Write doc\" to Write docs in Launch",
    ],
    [
      "MoveCheckItem",
      {
        checklist,
        checkItem,
        from: {
          checklist: { id: "cl0", name: "Later" },
        },
      },
      "moved Write docs from Later to Launch",
    ],
    [
      "MoveCheckItem",
      { checklist, checkItem },
      "moved Write docs in Launch",
    ],
    [
      "CheckCheckItem",
      { checklist, checkItem },
      "completed Write docs",
    ],
    [
      "UncheckCheckItem",
      { checklist, checkItem },
      "marked Write docs incomplete",
    ],
    ["CreateList", {}, "added the list Doing"],
    [
      "UpdateList",
      {
        old: { name: "Doin" },
      },
      "renamed the list \"Doin\" to Doing",
    ],
    [
      "UpdateList",
      {
        old: { color: null },
      },
      "changed the color of Doing",
    ],
    ["ArchiveList", {}, "archived the list Doing"],
    ["RestoreList", {}, "restored the list Doing"],
    ["DeleteList", {}, "deleted the list Doing"],
    [
      "MoveList",
      {
        from: {
          board: { id: "b0", name: "Backlog" },
        },
      },
      "moved the list Doing from Backlog",
    ],
    ["MoveList", {}, "moved the list Doing"],
    [
      "CopyList",
      {
        source: { id: "l0", name: "To do" },
      },
      "copied the list \"To do\" as Doing",
    ],
    [
      "CreateLabel",
      { label },
      "created the label Bug",
    ],
    [
      "DeleteLabel",
      { label },
      "deleted the label Bug",
    ],
    [
      "UpdateLabel",
      {
        label,
        old: { name: "Bugs" },
      },
      "renamed the label \"Bugs\" to Bug",
    ],
    [
      "UpdateLabel",
      {
        label,
        old: { color: "Orange" },
      },
      "changed the color of Bug",
    ],
  ])("reads %s %j", (type, data, expected) => {
    expect(read(sentence(entry(type, {
      ...onCard,
      ...data,
    }), "card"))).toEqual([expected])
  })

  const member = {
    id: "u2",
    username: "ben",
    firstName: "Ben",
    lastName: "Okafor",
  }
  const onWorkspace = { actor, workspace }

  it.each([
    [
      "CreateBoard",
      {},
      "card",
      "created Roadmap",
    ],
    [
      "CreateBoard",
      {},
      "board",
      "created this board",
    ],
    [
      "UpdateBoard",
      {
        old: { name: "Roadmp" },
      },
      "card",
      "renamed the board \"Roadmp\" to Roadmap",
    ],
    [
      "UpdateBoard",
      {
        old: { description: null },
      },
      "card",
      "edited the description of Roadmap",
    ],
    [
      "UpdateBoardSettings",
      {
        old: { commenting: "Members" },
      },
      "card",
      "changed who can comment",
    ],
    [
      "UpdateBoardSettings",
      {
        old: { addingMembers: "Admins" },
      },
      "card",
      "changed who can add members",
    ],
    [
      "UpdateBoardSettings",
      {
        old: { selfJoin: false },
      },
      "card",
      "changed whether people can join on their own",
    ],
    [
      "UpdateBoardSettings",
      {
        old: { visibility: "Private" },
      },
      "card",
      "changed the visibility of Roadmap",
    ],
    [
      "ArchiveBoard",
      {},
      "card",
      "archived Roadmap",
    ],
    [
      "RestoreBoard",
      {},
      "card",
      "restored Roadmap",
    ],
    [
      "DeleteBoard",
      {},
      "card",
      "deleted Roadmap",
    ],
    [
      "MoveBoard",
      {
        from: {
          workspace: { id: "w0", name: "Ops" },
        },
      },
      "card",
      "moved Roadmap from Ops to Product",
    ],
    [
      "MoveBoard",
      {
        from: {
          workspace: { id: "w0", name: "Ops" },
        },
      },
      "workspace",
      "moved Roadmap from Ops to this workspace",
    ],
    [
      "CopyBoard",
      {
        source: { id: "b0", name: "Backlog" },
      },
      "card",
      "copied \"Backlog\" as Roadmap",
    ],
    [
      "AddMember",
      { member, role: "Normal" },
      "card",
      "added Ben Okafor to Roadmap as a normal member",
    ],
    [
      "AddMember",
      { member, role: "Observer" },
      "board",
      "added Ben Okafor to this board as an observer",
    ],
    [
      "RemoveMember",
      { member, role: "Normal" },
      "card",
      "removed Ben Okafor from Roadmap",
    ],
    [
      "RemoveMember",
      { member: actor, role: "Normal" },
      "card",
      "left Roadmap",
    ],
    [
      "ChangeMemberRole",
      {
        member,
        role: { old: "Normal", new: "Admin" },
      },
      "card",
      "made Ben Okafor an admin on Roadmap",
    ],
  ])("reads %s %j in %s scope", (type, data, scope, expected) => {
    expect(read(sentence(entry(type, {
      ...onCard,
      ...data,
    }), scope as SentenceScope))).toEqual([expected])
  })

  it.each([
    [
      "CreateWorkspace",
      {},
      "board",
      "created Product",
    ],
    [
      "CreateWorkspace",
      {},
      "workspace",
      "created this workspace",
    ],
    [
      "DeleteWorkspace",
      {},
      "board",
      "deleted Product",
    ],
    [
      "UpdateWorkspace",
      {
        old: { name: "Prodct" },
      },
      "board",
      "renamed the workspace \"Prodct\" to Product",
    ],
    [
      "UpdateWorkspace",
      {
        old: { description: null },
      },
      "board",
      "edited the description of Product",
    ],
    [
      "UpdateWorkspace",
      {
        old: { visibility: "Private" },
      },
      "board",
      "changed the visibility of Product",
    ],
    [
      "AddMember",
      { member, role: "Admin" },
      "board",
      "added Ben Okafor to Product as a workspace admin",
    ],
    [
      "AddMember",
      { member, role: "Normal" },
      "workspace",
      "added Ben Okafor to this workspace as a workspace member",
    ],
    [
      "RemoveMember",
      { member, role: "Normal" },
      "board",
      "removed Ben Okafor from Product",
    ],
    [
      "RemoveMember",
      { member: actor, role: "Normal" },
      "board",
      "left Product",
    ],
    [
      "ChangeMemberRole",
      {
        member,
        role: { old: "Normal", new: "Admin" },
      },
      "board",
      "made Ben Okafor a workspace admin on Product",
    ],
  ])("reads workspace %s %j in %s scope", (type, data, scope, expected) => {
    expect(read(sentence(entry(type, {
      ...onWorkspace,
      ...data,
    }), scope as SentenceScope))).toEqual([expected])
  })

  it("reads an actor adding themselves as joining", () => {
    expect(read(sentence(entry("AddMember", { ...onCard, member: actor, role: "Normal" }), "board"))).toEqual(["joined this board as a normal member"])
  })

  it("reads a label with no name by its color", () => {
    const label = { id: "la1", name: "", color: "Yellow" }
    expect(read(sentence(entry("AddLabelToCard", { ...onCard, label }), "card"))).toEqual(["added a yellow label to this card"])
  })

  it("reads one line per old key on an UpdateCard, in the table's order", () => {
    const old = {
      labels: [],
      isDueComplete: false,
      title: "Fix logn",
      dueDate: null,
    }
    expect(read(sentence(entry("UpdateCard", { ...onCard, old }), "card"))).toEqual([
      "renamed this card from \"Fix logn\"",
      "added a due date to this card",
      "marked this card complete",
      "changed the labels on this card",
    ])
  })

  it("keeps names apart from the words around them", () => {
    expect(sentence(entry("CreateCard", onCard), "board").lines).toEqual([
      [
        "added ",
        { name: "Fix login" },
        " to ",
        { name: "Doing" },
      ],
    ])
  })

  it.each([
    [
      "UpdateCard",
      { old: {} },
    ],
    [
      "UpdateBoard",
      { old: {} },
    ],
    [
      "UpdateChecklist",
      {
        checklist: { id: "cl1", name: "Launch" },
        old: {},
      },
    ],
  ])("reads %s with nothing it can name as a change", (type, data) => {
    expect(read(sentence(entry(type, {
      ...onCard,
      ...data,
    }), "card"))).toEqual(["made a change"])
  })

  it("names a label with no name by its color", () => {
    const label = { id: "la1", name: "", color: "Yellow" }
    expect(read(sentence(entry("CreateLabel", { ...onCard, label }), "board"))).toEqual(["created the label yellow"])
  })

  it("reads an unknown type as a change", () => {
    expect(read(sentence(entry("SummonDragon", {}), "board"))).toEqual(["made a change"])
  })

  it("names the actor by first and last name", () => {
    expect(sentence(entry("CreateCard", onCard), "board").actor).toBe("Ana Silva")
  })

  it("names an actor with blank names by username", () => {
    const blank = { ...actor, firstName: "", lastName: " " }
    expect(sentence(entry("CreateCard", { ...onCard, actor: blank }), "board").actor).toBe("ana")
  })
})
