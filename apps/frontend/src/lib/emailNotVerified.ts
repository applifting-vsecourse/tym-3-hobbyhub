import { isRefusedFor } from "@/lib/apiError"

/** The server refuses until the person's e-mail is verified (F-03.2). */
export class EmailNotVerifiedError extends Error {
  constructor() {
    super("EMAIL_NOT_VERIFIED")
    this.name = "EmailNotVerifiedError"
  }
}

/**
 * For the `catch` of a call that publishes something (an event, a group):
 * turns the server's "verify your e-mail first" into an `EmailNotVerifiedError`
 * the page can explain, and rethrows anything else untouched.
 */
export function rethrowEmailNotVerified(error: unknown): never {
  if (isRefusedFor(error, "EMAIL_NOT_VERIFIED")) throw new EmailNotVerifiedError()
  throw error
}
