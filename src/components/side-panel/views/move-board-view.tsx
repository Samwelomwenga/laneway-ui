"use client"

import { Button } from "@/components/ui/button"
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

type MoveDestination = Readonly<{
  id: string
  name: string
  refusal?: string
}>

type MoveBoardViewProps = Readonly<{
  destinations: readonly MoveDestination[]
  chosen: string | undefined
  onChoose: (workspaceId: string) => void
  checkingChosen?: boolean
  onMove: (destination: MoveDestination) => void
  moving?: boolean
  error?: string
  onLoadMore?: () => void
  loadingMore?: boolean
}>

export function MoveBoardView({ destinations, chosen, onChoose, checkingChosen = false, onMove, moving = false, error, onLoadMore, loadingMore = false }: MoveBoardViewProps) {
  const target = destinations.find(destination => destination.id === chosen && destination.refusal === undefined)
  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col gap-section-gap overflow-y-auto px-6 pt-2 pb-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (target !== undefined)
          onMove(target)
      }}
    >
      <p className="text-body text-pretty">Members, lists, cards, and labels move with the board. Who counts as a guest follows the new workspace.</p>
      {destinations.length === 0
        ? <p className="text-body text-muted-foreground">You're in no other workspace to move it to.</p>
        : (
            <FieldSet disabled={moving}>
              <FieldLegend variant="label">Move to</FieldLegend>
              <RadioGroup value={chosen ?? null} onValueChange={value => onChoose(String(value))}>
                {destinations.map(destination => (
                  <FieldLabel key={destination.id} htmlFor={`move-to-${destination.id}`}>
                    <Field orientation="horizontal" data-disabled={destination.refusal !== undefined || undefined}>
                      <RadioGroupItem id={`move-to-${destination.id}`} value={destination.id} disabled={destination.refusal !== undefined} />
                      <FieldContent>
                        {destination.name}
                        {destination.refusal !== undefined && <FieldDescription>{destination.refusal}</FieldDescription>}
                      </FieldContent>
                    </Field>
                  </FieldLabel>
                ))}
              </RadioGroup>
              {onLoadMore && (
                <Button type="button" variant="link" size="inline" className="self-start" disabled={loadingMore} onClick={onLoadMore}>
                  {loadingMore
                    ? "Loading…"
                    : "Load more"}
                </Button>
              )}
            </FieldSet>
          )}
      {error !== undefined && <FieldError>{error}</FieldError>}
      {destinations.length > 0 && (
        <div>
          <Button type="submit" disabled={target === undefined || checkingChosen || moving}>
            {moving
              ? "Moving…"
              : "Move board"}
          </Button>
        </div>
      )}
    </form>
  )
}
