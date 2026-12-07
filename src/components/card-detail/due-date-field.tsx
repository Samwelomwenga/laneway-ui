"use client"

import type { CalendarDay } from "@/lib/card-fields"
import type { CardFaceData } from "@/types/board"
import { Calendar03Icon } from "@hugeicons/core-free-icons"
import { useId, useState } from "react"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { dueText, fromCalendarDay, toCalendarDay } from "@/lib/card-fields"
import { cn } from "@/lib/utils"

export function DueDateField({
  due,
  onChange,
  onCompleteChange,
}: Readonly<{
  due: CardFaceData["due"]
  onChange: (date: CalendarDay | undefined) => void
  onCompleteChange?: (complete: boolean) => void
}>) {
  const [open, setOpen] = useState(false)
  const headingId = useId()
  const doneId = useId()

  function choose(date: CalendarDay | undefined) {
    onChange(date)
    setOpen(false)
  }

  return (
    <div role="group" aria-labelledby={headingId} className="flex flex-col gap-field-gap">
      <h3 id={headingId} className="text-heading">Due date</h3>
      <div className="flex flex-wrap items-center gap-3">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            render={(
              <Button
                variant="secondary"
                className={cn(
                  due?.complete === true && "text-success",
                  due?.overdue === true && "text-destructive",
                )}
              />
            )}
          >
            <Icon icon={Calendar03Icon} />
            {due
              ? dueText(due)
              : "Set a due date"}
          </PopoverTrigger>
          <PopoverContent align="start" className="w-auto p-3">
            <PopoverTitle className="sr-only">Due date</PopoverTitle>
            <Calendar
              mode="single"
              selected={due && fromCalendarDay(due.date)}
              defaultMonth={due && fromCalendarDay(due.date)}
              onSelect={date => choose(date && toCalendarDay(date))}
            />
            {due && (
              <Button variant="ghost" className="self-end" onClick={() => choose(undefined)}>
                Remove due date
              </Button>
            )}
          </PopoverContent>
        </Popover>
        {due && onCompleteChange && (
          <div className="flex items-center gap-2">
            <Checkbox
              id={doneId}
              checked={due.complete === true}
              onCheckedChange={checked => onCompleteChange(checked)}
            />
            <Label htmlFor={doneId}>Done</Label>
          </div>
        )}
      </div>
    </div>
  )
}
