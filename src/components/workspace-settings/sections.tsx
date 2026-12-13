import type { WorkspaceVisibility } from "@/types/api/workspace"
import { Globe02Icon, LockIcon } from "@hugeicons/core-free-icons"
import Link from "next/link"
import { Icon } from "@/components/icon"
import { Mascot } from "@/components/mascot"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"

export const VISIBILITY: Record<WorkspaceVisibility, { icon: typeof LockIcon, help: string }> = {
  Private: { icon: LockIcon, help: "Only members of the workspace and of its boards find it." },
  Public: { icon: Globe02Icon, help: "Anyone signed in to Laneway can read it and its Public boards." },
}

export function SectionHeading({ title, description }: Readonly<{ title: string, description: string }>) {
  return (
    <div className="mb-6">
      <h2 className="text-title">{title}</h2>
      <p className="mt-1 max-w-[68ch] text-body text-muted-foreground">{description}</p>
    </div>
  )
}

type GeneralProps = Readonly<{
  name: string
  description: string
  visibility: WorkspaceVisibility
}>

export function GeneralDetails({ name, description, visibility }: GeneralProps) {
  return (
    <dl className="flex flex-col gap-form-gap">
      <div>
        <dt className="text-meta text-muted-foreground">Name</dt>
        <dd className="text-body break-words">{name}</dd>
      </div>
      <div>
        <dt className="text-meta text-muted-foreground">Description</dt>
        <dd className="max-w-[68ch] text-body break-words whitespace-pre-line">
          {description === ""
            ? "No description"
            : description}
        </dd>
      </div>
      <div>
        <dt className="text-meta text-muted-foreground">Visibility</dt>
        <dd className="flex flex-wrap items-center gap-1.5 text-body">
          <Icon icon={VISIBILITY[visibility].icon} />
          {visibility}
          <span className="text-muted-foreground">{`· ${VISIBILITY[visibility].help}`}</span>
        </dd>
      </div>
    </dl>
  )
}

export function NotAWorkspaceMember() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia>
          <Mascot expression="puzzled" size="hero" />
        </EmptyMedia>
        <EmptyTitle level={1}>Only workspace members see this page.</EmptyTitle>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="secondary" nativeButton={false} render={<Link href="/" />}>Go to your boards</Button>
      </EmptyContent>
    </Empty>
  )
}
