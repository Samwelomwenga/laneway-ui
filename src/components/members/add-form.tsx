"use client"

import type { BoardRole } from "@/lib/members"
import type { Adding, AddResult } from "@/types/people"
import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircleIcon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons"
import { useState } from "react"
import { Controller, FormProvider, useForm } from "react-hook-form"
import { z } from "zod"
import { TextField } from "@/components/auth/text-field"
import { Icon } from "@/components/icon"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select"
import { BOARD_ROLES, ROLES } from "@/lib/members"
import { addTargetField, toAddTarget } from "@/lib/people/add-target"
import { cn } from "@/lib/utils"

type AddFormProps = Readonly<Adding>

type ResultLine = { tone: "ok" | "error", text: string }

const addSchema = z.object({
  usernameOrEmail: addTargetField,
  role: z.enum(BOARD_ROLES),
})

function resultLine(result: AddResult): ResultLine | undefined {
  switch (result.status) {
    case "joined":
      return {
        tone: "ok",
        text: result.guest
          ? `${result.fullName} joined the board as a guest.`
          : `${result.fullName} joined the board.`,
      }
    case "invited":
      return { tone: "ok", text: `We emailed an invite to ${result.email}. It lasts 30 days.` }
    case "refused":
      return { tone: "error", text: result.message }
    case "failed":
      return { tone: "error", text: "Couldn't add them." }
    case "invalid":
      return undefined
  }
}

export function AddForm({ roles, onAdd }: AddFormProps) {
  const [result, setResult] = useState<ResultLine>()
  const form = useForm({
    resolver: zodResolver(addSchema),
    defaultValues: { usernameOrEmail: "", role: "normal" as BoardRole },
  })
  const pending = form.formState.isSubmitting
  const roleItems = BOARD_ROLES.filter(role => roles.includes(role)).map(role => ({ value: role, label: ROLES[role].name }))

  async function add({ usernameOrEmail, role }: z.infer<typeof addSchema>) {
    setResult(undefined)
    const added = await onAdd(toAddTarget(usernameOrEmail), role)
    if (added.status === "invalid")
      form.setError("usernameOrEmail", { type: "server", message: added.message })
    else if (added.status === "joined" || added.status === "invited")
      form.resetField("usernameOrEmail")
    setResult(resultLine(added))
    form.setFocus("usernameOrEmail")
  }

  return (
    <FormProvider {...form}>
      <form
        noValidate
        aria-label="Add people"
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          void form.handleSubmit(add)(event)
        }}
      >
        <div className="flex flex-wrap items-start gap-2 [&>[data-slot=field]]:min-w-48 [&>[data-slot=field]]:flex-1">
          <TextField name="usernameOrEmail" label="Username or email" autoComplete="off" />
          <Controller
            control={form.control}
            name="role"
            render={({ field }) => (
              <div className="w-32 pt-6">
                <Select items={roleItems} value={field.value} onValueChange={role => role !== null && field.onChange(role)}>
                  <SelectTrigger aria-label="Role" className="w-full" />
                  <SelectContent>
                    {roleItems.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
          />
          <div className="pt-6">
            <Button type="submit" disabled={pending}>{pending ? "Adding…" : "Add"}</Button>
          </div>
        </div>
        <p
          role={result?.tone === "error"
            ? "alert"
            : "status"}
          className={cn("flex items-start gap-1.5 text-meta empty:hidden", result?.tone === "error"
            ? "text-destructive"
            : "text-success")}
        >
          {result && (
            <>
              <Icon
                icon={result.tone === "error"
                  ? AlertCircleIcon
                  : CheckmarkCircle02Icon}
                className="mt-0.5 shrink-0"
              />
              {result.text}
            </>
          )}
        </p>
      </form>
    </FormProvider>
  )
}
