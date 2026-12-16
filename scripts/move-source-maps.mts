import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises"
import path from "node:path"
import process from "node:process"

const STATIC_DIR = ".next/static"
const MAPS_DIR = ".next/source-maps"
const MAP_URL = /\/\/# sourceMappingURL=(\S+\.map)\s*$/

const files = await readdir(STATIC_DIR, { recursive: true })

// Turbopack hashes a map's name apart from its chunk's, so only the chunk's last line can say which map is its own.
const index: Record<string, string> = {}
for (const chunk of files.filter(file => file.endsWith(".js"))) {
  const mapUrl = MAP_URL.exec(await readFile(path.join(STATIC_DIR, chunk), "utf8"))?.[1]
  if (mapUrl !== undefined) {
    index[chunk] = path.join(path.dirname(chunk), mapUrl)
  }
}

const maps = files.filter(file => file.endsWith(".map"))
for (const file of maps) {
  const target = path.join(MAPS_DIR, file)
  await mkdir(path.dirname(target), { recursive: true })
  await rename(path.join(STATIC_DIR, file), target)
}
await mkdir(MAPS_DIR, { recursive: true })
await writeFile(path.join(MAPS_DIR, "index.json"), `${JSON.stringify(index, null, 2)}\n`)
process.stdout.write(`Moved ${maps.length} source maps from ${STATIC_DIR} to ${MAPS_DIR}\n`)
