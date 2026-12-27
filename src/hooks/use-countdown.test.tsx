import { act, cleanup, render, screen } from "@testing-library/react"
import { Activity } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useCountdown } from "@/hooks/use-countdown"

const START = new Date("2027-01-01T09:00:00Z").getTime()

function Countdown({ seconds, startedAt }: Readonly<{ seconds: number, startedAt: number }>) {
  return <p role="timer">{useCountdown(seconds, startedAt)}</p>
}

function shown() {
  return screen.getByRole("timer", { hidden: true }).textContent
}

function pass(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds)
  })
}

beforeEach(() => {
  vi.useFakeTimers({ now: START })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe("useCountdown", () => {
  it("ticks down once a second and stops at zero", () => {
    render(<Countdown seconds={3} startedAt={START} />)
    expect(shown()).toBe("3")

    pass(1000)
    expect(shown()).toBe("2")

    pass(5000)
    expect(shown()).toBe("0")
  })

  it("counts the time the device slept", () => {
    render(<Countdown seconds={900} startedAt={START} />)

    vi.setSystemTime(START + 10 * 60_000)
    pass(1000)

    expect(shown()).toBe("299")
  })

  it("counts the time Next kept its page hidden", () => {
    const { rerender } = render(<Activity mode="visible"><Countdown seconds={900} startedAt={START} /></Activity>)

    rerender(<Activity mode="hidden"><Countdown seconds={900} startedAt={START} /></Activity>)
    pass(10 * 60_000)
    rerender(<Activity mode="visible"><Countdown seconds={900} startedAt={START} /></Activity>)

    expect(shown()).toBe("300")
  })

  it("starts over when the same wait comes back later", () => {
    const { rerender } = render(<Countdown seconds={60} startedAt={START} />)
    pass(45_000)
    expect(shown()).toBe("15")

    rerender(<Countdown seconds={60} startedAt={START + 45_000} />)

    expect(shown()).toBe("60")
  })
})
