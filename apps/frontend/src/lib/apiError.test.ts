import { HTTPError } from "ky"
import { describe, expect, it } from "vitest"
import { z } from "zod"

import { i18n } from "@/i18n"
import {
  apiErrorOf,
  errorCodesOf,
  errorDetailsOf,
  errorText,
  isRefusedFor,
  refusalOf,
} from "@/lib/apiError"

// A failed request as ky hands it over: the body already read into `data`.
const failed = (status: number, data: unknown): HTTPError => {
  const request = new Request("http://localhost/api/x")
  const error = new HTTPError(new Response(null, { status }), request, {} as never)
  return Object.assign(error, { data })
}

const refused = (violations: string[], details?: Record<string, unknown>, status = 400) =>
  failed(status, {
    statusCode: status,
    code: violations[0],
    violations,
    message: "English for developers",
    ...(details ? { details } : {}),
  })

describe("apiErrorOf", () => {
  it("reads the API's body of a failure", () => {
    expect(apiErrorOf(refused(["EVENT_FULL"]))).toMatchObject({
      statusCode: 400,
      code: "EVENT_FULL",
      violations: ["EVENT_FULL"],
    })
  })

  it("is null for a body in another shape, or for no request at all", () => {
    expect(apiErrorOf(failed(502, "<html>Bad Gateway</html>"))).toBeNull()
    expect(apiErrorOf(failed(400, { message: ["EVENT_FULL"] }))).toBeNull()
    expect(apiErrorOf(new TypeError("Failed to fetch"))).toBeNull()
  })
})

describe("errorCodesOf and isRefusedFor", () => {
  it("know every reason, whatever the status", () => {
    const error = refused(["EVENT_FULL", "EMAIL_NOT_VERIFIED"], undefined, 409)

    expect(errorCodesOf(error)).toEqual(["EVENT_FULL", "EMAIL_NOT_VERIFIED"])
    expect(isRefusedFor(error, "EMAIL_NOT_VERIFIED")).toBe(true)
    expect(isRefusedFor(error, "PREMIUM_REQUIRED")).toBe(false)
    expect(errorCodesOf(new Error("boom"))).toEqual([])
  })
})

describe("refusalOf", () => {
  const codes = z.enum(["EVENT_FULL", "EVENT_STARTED"])

  it("gives the reasons the caller can explain", () => {
    expect(refusalOf(refused(["EVENT_FULL", "EVENT_STARTED"]), codes)).toEqual([
      "EVENT_FULL",
      "EVENT_STARTED",
    ])
  })

  it("is null when one of the reasons is not the caller's", () => {
    expect(refusalOf(refused(["EVENT_FULL", "NOT_FOUND"]), codes)).toBeNull()
    expect(refusalOf(new Error("boom"), codes)).toBeNull()
  })
})

describe("errorDetailsOf", () => {
  const blockers = z.object({ blockers: z.array(z.object({ id: z.string() })) })

  it("reads the data next to the reason", () => {
    const error = refused(["DELETION_BLOCKED"], { blockers: [{ id: "e1" }] }, 409)

    expect(errorDetailsOf(error, blockers)).toEqual({ blockers: [{ id: "e1" }] })
  })

  it("is null without them", () => {
    expect(errorDetailsOf(refused(["DELETION_BLOCKED"]), blockers)).toBeNull()
  })
})

describe("errorText", () => {
  const t = i18n.t

  it("takes the feature's sentence of the code first", () => {
    expect(errorText(t, refused(["EVENT_FULL"]), "participationRequests.refused")).toBe(
      i18n.t("participationRequests.refused.EVENT_FULL"),
    )
  })

  it("falls back to the shared sentence of the code", () => {
    expect(errorText(t, refused(["NOT_FOUND"], undefined, 404), "rating.refused")).toBe(
      "Tohle na HobbyHubu už není.",
    )
  })

  it("says what failed in general for an unknown code or no API body", () => {
    expect(errorText(t, refused(["SOMETHING_NEW"]))).toBe("Došlo k neočekávané chybě.")
    expect(errorText(t, new TypeError("Failed to fetch"))).toBe("Došlo k neočekávané chybě.")
  })
})
