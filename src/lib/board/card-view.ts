import type { CachedCardView, CachedChecklist, ChecklistData } from "@/types/board"
import { inOrder } from "@/lib/board/placement"

function toChecklist(checklist: CachedChecklist): ChecklistData {
  return {
    id: checklist.id,
    name: checklist.name,
    archived: checklist.isArchived,
    items: inOrder(checklist.checkItems).map(item => ({
      id: item.id,
      name: item.name,
      checked: item.isChecked,
      ...(item.pending && { pending: true }),
    })),
    ...(checklist.pending && { pending: true }),
  }
}

export function toCardBody(view: CachedCardView): { description: string, checklists: ChecklistData[] } {
  const sorted = inOrder(view.checklists)
  return {
    description: view.description,
    checklists: [
      ...sorted.filter(checklist => !checklist.isArchived),
      ...sorted.filter(checklist => checklist.isArchived),
    ].map(toChecklist),
  }
}
