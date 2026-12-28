import type { ProofOfUser } from "@/types/api/auth"
import type { DataExportStatus } from "@/types/api/data-export"
import { apiClient } from "@/lib/api/client"
import { ExportDroppedError } from "@/lib/api/errors"

type DownloadOptions = Readonly<{
  signal: AbortSignal
  onAccepted: () => void
  onReceived: (totalBytes: number) => void
}>

export async function getDataExportStatus(signal?: AbortSignal): Promise<DataExportStatus> {
  return apiClient.get("/data-export", { signal })
}

export async function downloadDataExport(password: ProofOfUser["password"], { signal, onAccepted, onReceived }: DownloadOptions): Promise<File> {
  const response = await apiClient.postUnread("/data-export", { password }, { signal })
  onAccepted()
  const chunks = await readChunks(response, onReceived).catch((error: unknown) => {
    throw new ExportDroppedError(error)
  })
  return new File(chunks, fileNameOf(response), { type: "application/zip" })
}

async function readChunks(response: Response, onReceived: DownloadOptions["onReceived"]): Promise<BlobPart[]> {
  const chunks: BlobPart[] = []
  const reader = response.body?.getReader()
  let received = 0
  for (let read = await reader?.read(); read?.done === false; read = await reader?.read()) {
    chunks.push(read.value)
    received += read.value.byteLength
    onReceived(received)
  }
  return chunks
}

function fileNameOf(response: Response): string {
  const disposition = response.headers.get("content-disposition") ?? ""
  return /filename="?([^";]+)/.exec(disposition)?.[1] ?? "laneway-data-export.zip"
}
