import { callApi } from "@/lib/api/client"

export async function GET(request: Request): Promise<Response> {
  const username = new URL(request.url).searchParams.get("username") ?? ""
  const reply = await callApi(`/api/v1/auth/username-available?${new URLSearchParams({ username })}`, { incoming: request.headers })
  const headers = reply.retryAfterSeconds === null
    ? undefined
    : {
        "retry-after": String(reply.retryAfterSeconds),
      }
  return reply.body === null
    ? new Response(null, { status: reply.status, headers })
    : Response.json(reply.body, { status: reply.status, headers })
}
