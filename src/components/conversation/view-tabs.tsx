import type { ConversationView } from "@/types/conversation"
import { TabsList, TabsTrigger } from "@/components/ui/tabs"

export const VIEWS: readonly ConversationView[] = ["comments", "all"]

const TAB_NAMES: Record<ConversationView, string> = {
  comments: "Comments",
  all: "All",
}

export function isView(value: unknown): value is ConversationView {
  return typeof value === "string" && Object.hasOwn(TAB_NAMES, value)
}

export function ViewTabsList() {
  return (
    <TabsList aria-label="Show">
      {VIEWS.map(view => <TabsTrigger key={view} value={view}>{TAB_NAMES[view]}</TabsTrigger>)}
    </TabsList>
  )
}
