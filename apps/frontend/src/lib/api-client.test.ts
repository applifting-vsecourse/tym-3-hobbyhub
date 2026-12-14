import { afterEach, describe, expect, it, vi } from "vitest"

import { api, HTTPError } from "@/lib/api-client"

// The server's answer, through the real ky: it reads an error body before
// the hooks run, which a mocked `api` would never show.
const respond = (status: number, body: string, contentType = "application/json") =>
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve(new Response(body, { status, headers: { "Content-Type": contentType } })),
    ),
  )

const failure = (request: Promise<unknown>) =>
  request.then(
    () => {
      throw new Error("The request did not fail")
    },
    (error: unknown) => error,
  )

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("api", () => {
  // #374: the API's one body of a failure.
  const refusal = (code: string, statusCode = 400) =>
    JSON.stringify({ statusCode, code, violations: [code], message: "English for developers" })

  it("puts the translated sentence of the code on a failed request", async () => {
    respond(404, refusal("NOT_FOUND", 404))

    const error = await failure(api.get("events/e1").json())

    expect(error).toBeInstanceOf(HTTPError)
    expect((error as HTTPError).message).toBe("Tohle na HobbyHubu už není.")
  })

  it("says what failed in general for a code without a sentence", async () => {
    respond(400, refusal("SOMETHING_NEW"))

    const error = await failure(api.post("events", { json: {} }).json())

    expect((error as HTTPError).message).toBe("Došlo k neočekávané chybě.")
  })

  it("keeps ky's message when the body has none", async () => {
    respond(502, "<html>Bad Gateway</html>", "text/html")

    const error = await failure(api.get("events").json())

    expect(error).toBeInstanceOf(HTTPError)
    expect((error as HTTPError).message).toContain("502")
  })
})
