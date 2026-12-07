import type { Metadata } from "next"
import { FIXTURE_ADMIN } from "@/app/specimen/board/fixture"
import { FixtureBoard } from "@/app/specimen/board/fixture-board"

export const metadata: Metadata = {
  title: "Fixture board · Laneway",
}

export default function FixtureBoardPage() {
  return <FixtureBoard viewer={FIXTURE_ADMIN} />
}
