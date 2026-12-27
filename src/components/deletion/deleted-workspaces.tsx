import type { DeletionPreview } from "@/types/api/auth"

type DeletedWorkspacesProps = Readonly<{
  workspaces: DeletionPreview["soleMemberWorkspaces"]
  headingLevel: 2 | 3
}>

export function DeletedWorkspaces({ workspaces, headingLevel }: DeletedWorkspacesProps) {
  if (workspaces.length === 0) {
    return null
  }
  const Heading = `h${headingLevel}` as const
  return (
    <section aria-labelledby="deleted-workspaces" className="mt-section-gap max-w-[68ch]">
      <Heading id="deleted-workspaces" className="text-heading">Workspaces that get deleted too</Heading>
      <p className="mt-1 text-body text-muted-foreground">You're the only member, so they go with all their boards, even ones you share with guests.</p>
      <ul className="mt-2 flex list-disc flex-col gap-1 ps-5 text-body">
        {workspaces.map(workspace => <li key={workspace.id} className="break-words">{workspace.name}</li>)}
      </ul>
    </section>
  )
}
