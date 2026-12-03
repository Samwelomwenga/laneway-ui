import type { Metadata } from "next"
import { FIXTURE_OBSERVER } from "@/app/specimen/board/fixture"
import { FixtureBoard } from "@/app/specimen/board/fixture-board"

export const metadata: Metadata = {
  title: "Fixture board as an observer · Laneway",
}

export default function ObserverBoardPage() {
  return <FixtureBoard viewer={FIXTURE_OBSERVER} />
}
