import { Mascot } from "@/components/mascot"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar"

export default function Home() {
  return (
    <SidebarInset>
      <header className="flex items-center gap-2 px-list-gap py-3">
        <SidebarTrigger label="Workspace and boards" />
      </header>
      <BoardsPlaceholder />
    </SidebarInset>
  )
}

function BoardsPlaceholder() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia>
          <Mascot expression="welcoming" size="hero" />
        </EmptyMedia>
        <EmptyTitle level={1}>You're in.</EmptyTitle>
        <EmptyDescription>Your boards will live here. They're on the way.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}
