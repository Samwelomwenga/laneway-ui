import type { BoardMember } from "@/types/board"
import { MemberAvatar, OverflowDisc } from "@/components/members/member-avatar"
import { Button } from "@/components/ui/button"
import { stackFaces } from "@/lib/members"
import { cn } from "@/lib/utils"

const RING = "ring-2 ring-background"

type MemberStackProps = Readonly<Omit<React.ComponentProps<typeof Button>, "children" | "aria-label"> & {
  members: Pick<BoardMember, "id" | "fullName" | "pictureUrl">[]
  /** Read before the count, as in "Board members, 4". */
  label: string
  totalCount?: number
}>

export function MemberStack({ members, label, totalCount = members.length, className, ...button }: MemberStackProps) {
  const { faces, overflow } = stackFaces(members, totalCount)

  return (
    <Button variant="ghost" aria-label={`${label}, ${totalCount}`} className={cn("px-1", className)} {...button}>
      <span className="flex -space-x-1.5">
        {faces.map(member => <MemberAvatar key={member.id} member={member} className={RING} />)}
        {overflow > 0 && <OverflowDisc count={overflow} className={RING} />}
      </span>
    </Button>
  )
}
