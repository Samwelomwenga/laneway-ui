import type { MascotSize } from "@/components/mascot-still"
import { MascotStill } from "@/components/mascot-still"
import { WelcomingClip } from "@/components/welcoming-clip"
import { cn } from "@/lib/utils"

export const STILL_EXPRESSIONS = [
  "neutral",
  "inviting",
  "puzzled",
  "apologetic",
  "waiting",
  "pleased",
] as const

export type StillExpression = typeof STILL_EXPRESSIONS[number]

type MascotProps = Readonly<{ size: MascotSize, className?: string } & (
  | { expression: StillExpression | "welcoming" }
  | { expression: "pointing", toward: "left" | "right" }
)>

export function Mascot(props: MascotProps) {
  const { size } = props
  const className = cn(
    "shrink-0",
    props.expression === "pointing" && props.toward === "left" && "-scale-x-100",
    props.className,
  )
  if (props.expression === "welcoming")
    return <WelcomingClip size={size} className={className} />
  return <MascotStill file={`cobble-${props.expression}.png`} size={size} className={className} />
}
