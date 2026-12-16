import { readFile } from "node:fs/promises"
import { SourceMap } from "node:module"
import path from "node:path"
import process from "node:process"

const USAGE = "Usage: pnpm resolve-frame <source-maps dir> <frame filename> <line> <column>\n"
  + "The dir is a release's source-maps artifact. The other three are a Faro frame's filename, lineno, and colno.\n"

const [mapsDir, filename, line, column] = process.argv.slice(2)
if (mapsDir === undefined || filename === undefined || line === undefined || column === undefined) {
  process.stderr.write(USAGE)
  process.exit(2)
}

const chunk = new URL(filename, "https://laneway.invalid").pathname.replace(/^\/_next\/static\//, "")
const index = JSON.parse(await readFile(path.join(mapsDir, "index.json"), "utf8")) as Record<string, string>
const mapFile = index[chunk]
if (mapFile === undefined) {
  process.stderr.write(`${chunk} has no source map in ${mapsDir}. Check the maps came from the same release.\n`)
  process.exit(1)
}
const payload: unknown = JSON.parse(await readFile(path.join(mapsDir, mapFile), "utf8"))
const origin = new SourceMap(payload as ConstructorParameters<typeof SourceMap>[0]).findOrigin(Number(line), Number(column))

if (!("fileName" in origin)) {
  process.stderr.write(`No source position for ${chunk}:${line}:${column}\n`)
  process.exit(1)
}
const name = origin.name === undefined
  ? ""
  : ` (${origin.name})`
process.stdout.write(`${origin.fileName}:${origin.lineNumber}:${origin.columnNumber}${name}\n`)
