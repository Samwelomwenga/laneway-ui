import type { CardView } from "@/types/api/card"
import type { Checklist } from "@/types/api/checklist"
import type { CheckItem } from "@/types/board"
import { inOrder } from "@/lib/board/placement"

function mergeOpenChecklistItems(checklists: Checklist[]): CheckItem[] {
  return inOrder(checklists.filter(checklist => !checklist.isArchived))
    .flatMap(checklist => inOrder(checklist.checkItems))
    .map(item => ({
      id: item.id,
      name: item.name,
      checked: item.isChecked,
    }))
}

export function toCardBody(view: CardView): { description: string, checkItems: CheckItem[] } {
  return {
    description: view.description,
    checkItems: mergeOpenChecklistItems(view.checklists),
  }
}
