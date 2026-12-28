import type { GoogleConfirmation } from "@/hooks/use-google-confirmation"
import type { ProofOfUser } from "@/types/api/auth"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { downloadDataExport, getDataExportStatus } from "@/lib/api/data-export"
import { ApiError } from "@/lib/api/errors"
import { dataExportKeys } from "@/lib/queries/keys"
import { saveFile } from "@/lib/save-file"

export function useDataExportStatus() {
  return useQuery({
    queryKey: dataExportKeys.root,
    queryFn: async ({ signal }) => getDataExportStatus(signal),
    staleTime: 0,
  })
}

export function useDownloadData({ onFailed }: Pick<GoogleConfirmation, "onFailed">) {
  const queryClient = useQueryClient()
  const [receiving, setReceiving] = useState<{ bytes: number } | null>(null)
  const runningRef = useRef<AbortController>(null)
  useEffect(() => () => runningRef.current?.abort(), [])

  const mutation = useMutation({
    mutationFn: async (password: ProofOfUser["password"]) => {
      const running = new AbortController()
      runningRef.current = running
      setReceiving(null)
      const file = await downloadDataExport(password, {
        signal: running.signal,
        onAccepted: () => setReceiving({ bytes: 0 }),
        onReceived: totalBytes => setReceiving({ bytes: totalBytes }),
      })
      saveFile(file)
      return file.name
    },
    // The default holds an offline submit until the connection returns, then sends it even if the form closed.
    networkMode: "always",
    meta: {
      lostChange: () => "Download your data",
    },
    onError: onFailed,
    onSettled: async (_fileName, error) => {
      const refreshed = queryClient.invalidateQueries({ queryKey: dataExportKeys.root })
      if (error instanceof ApiError && error.hasCode("tooManyExports")) {
        await refreshed
      }
    },
  })

  return {
    mutation,
    receiving: mutation.isPending
      ? receiving
      : null,
  }
}
