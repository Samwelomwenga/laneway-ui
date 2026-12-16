export type TelemetryPipeline = {
  flush: () => Promise<void>
  shutdown: () => Promise<void>
}
