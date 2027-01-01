import { HTTPError } from "ky"
import { describe, expect, it } from "vitest"

import { apiErrorBody } from "@/test/apiError"

import { privateDetailsErrorsOf } from "@/features/profile/lib/privateDetailsErrors"

const refused = (status: number, data: unknown) =>
  Object.assign(
    new HTTPError(
      new Response("{}", { status }),
      new Request("http://x/api/profile/private"),
      {} as never,
    ),
    { data },
  )

describe("privateDetailsErrorsOf", () => {
  it.each([
    ["UNDERAGE", "birthYear", "auth.validation.underage"],
    ["BIRTH_YEAR_LOCKED", "birthYear", "profile.private.birthYearLocked"],
    ["INVALID_BIRTH_YEAR", "birthYear", "auth.validation.birthYearInvalid"],
    ["INVALID_GENDER", "gender", "auth.validation.genderRequired"],
  ])("puts %s under the field it is about", (code, field, message) => {
    expect(privateDetailsErrorsOf(refused(400, apiErrorBody([code])))).toEqual([{ field, message }])
  })

  it("reads every code the server sent", () => {
    expect(
      privateDetailsErrorsOf(refused(400, apiErrorBody(["INVALID_GENDER", "UNDERAGE"]))),
    ).toHaveLength(2)
  })

  it.each([
    ["a server error", refused(500, apiErrorBody(["INTERNAL_SERVER_ERROR"], { status: 500 }))],
    ["another refusal", refused(400, apiErrorBody(["VALIDATION_FAILED"]))],
    ["a body without a message", refused(400, undefined)],
    ["no connection", new TypeError("Failed to fetch")],
  ])("finds no field for %s", (_case, error) => {
    expect(privateDetailsErrorsOf(error)).toEqual([])
  })
})
