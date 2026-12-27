import type { CalendarDay } from "@/lib/card-fields"
import { apiClient } from "@/lib/api/client"

export async function acceptTerms(termsVersion: CalendarDay): Promise<void> {
  await apiClient.post("/terms/acceptances", { termsVersion })
}
