/** The image's HEALTHCHECK, and the E2E web server's ready check. */
export function GET(): Response {
  return new Response("ok")
}
