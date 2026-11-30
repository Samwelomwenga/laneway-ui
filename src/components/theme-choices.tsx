"use client"

import { useTheme } from "next-themes"
import { DropdownMenuGroup, DropdownMenuGroupLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { useBrowserValue } from "@/hooks/use-browser-value"

const THEMES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
] as const

export function ThemeMenuGroup() {
  const { theme, setTheme } = useTheme()

  return (
    <DropdownMenuGroup>
      <DropdownMenuGroupLabel>Theme</DropdownMenuGroupLabel>
      <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
        {THEMES.map(({ value, label }) => (
          <DropdownMenuRadioItem key={value} value={value} closeOnClick={false}>{label}</DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  )
}

/** The server can't know the stored theme, so nothing shows as picked until hydration. */
export function ThemeRadioGroup() {
  const { theme, setTheme } = useTheme()
  const hydrated = useBrowserValue(() => true, false)

  return (
    <RadioGroup<string | null>
      aria-label="Theme"
      value={hydrated
        ? (theme ?? null)
        : null}
      onValueChange={(value) => {
        if (value !== null) {
          setTheme(value)
        }
      }}
    >
      {THEMES.map(({ value, label }) => (
        <Label key={value} className="gap-2.5">
          <RadioGroupItem value={value} />
          {label}
        </Label>
      ))}
    </RadioGroup>
  )
}
