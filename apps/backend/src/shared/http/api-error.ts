import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ValidationError } from 'class-validator';

/**
 * #374: the one body of every failed request. The client tells the reasons
 * apart by `code` and translates them; `message` is English for logs and
 * Swagger and is never shown to a person.
 *
 * - `code` — the main reason, always `violations[0]`.
 * - `violations` — every reason at once, as a domain rule returns them.
 * - `details` — data the client shows next to the reason, e.g. what blocks
 *   deleting an account. Never a reason of its own.
 */
export type ApiErrorBody = {
  statusCode: number;
  code: string;
  violations: string[];
  message: string;
  details?: Record<string, unknown>;
};

/** The code of a failure that names no reason of its own: `NOT_FOUND`, … */
export const codeOfStatus = (status: number): string =>
  (HttpStatus as Record<number, string | undefined>)[status] ?? 'ERROR';

/** What a DTO refused: each refused field and the constraints it broke. */
export const VALIDATION_FAILED = 'VALIDATION_FAILED';

type ApiErrorOptions = {
  /** The English sentence; by default the sentences of `messages`, or the codes. */
  message?: string;
  /** A module's English sentence for each of its codes. */
  messages?: Readonly<Partial<Record<string, string>>>;
  details?: Record<string, unknown>;
};

// The built-in subclasses, so `toThrow(NotFoundException)` and Nest's own
// handling keep working for an error made here.
const exceptionOf = (status: HttpStatus, body: ApiErrorBody): HttpException => {
  switch (status) {
    case HttpStatus.BAD_REQUEST:
      return new BadRequestException(body);
    case HttpStatus.UNAUTHORIZED:
      return new UnauthorizedException(body);
    case HttpStatus.FORBIDDEN:
      return new ForbiddenException(body);
    case HttpStatus.NOT_FOUND:
      return new NotFoundException(body);
    case HttpStatus.CONFLICT:
      return new ConflictException(body);
    default:
      return new HttpException(body, status);
  }
};

/**
 * A failure in the shape of {@link ApiErrorBody}. Give the codes the client
 * tells apart; the first one is the `code`.
 *
 * @example throw apiError(HttpStatus.BAD_REQUEST, violations, { messages: VIOLATION_MESSAGES });
 * @example throw apiError(HttpStatus.NOT_FOUND, ['EVENT_NOT_FOUND'], { message: 'Event not found' });
 */
export function apiError(
  status: HttpStatus,
  violations: readonly string[],
  { message, messages, details }: ApiErrorOptions = {},
): HttpException {
  const reasons =
    violations.length > 0 ? [...violations] : [codeOfStatus(status)];
  return exceptionOf(status, {
    statusCode: status,
    code: reasons[0],
    violations: reasons,
    message:
      message ??
      reasons.map((reason) => messages?.[reason] ?? reason).join(', '),
    ...(details ? { details } : {}),
  });
}

// `children` are the fields of a nested DTO, named by their path.
const refusedFields = (
  errors: ValidationError[],
  parent = '',
): Record<string, string[]> =>
  Object.fromEntries(
    errors.flatMap((error) => {
      const path = parent ? `${parent}.${error.property}` : error.property;
      const own = error.constraints
        ? [[path, Object.keys(error.constraints)] as const]
        : [];
      return [
        ...own,
        ...Object.entries(refusedFields(error.children ?? [], path)),
      ];
    }),
  );

const messagesOf = (errors: ValidationError[]): string[] =>
  errors.flatMap((error) => [
    ...Object.values(error.constraints ?? {}),
    ...messagesOf(error.children ?? []),
  ]);

/**
 * The `exceptionFactory` of every `ValidationPipe`: a refused DTO is
 * `VALIDATION_FAILED`, with the refused fields and their constraints
 * (`{ title: ['maxLength'] }`) in `details.fields`.
 */
export const validationFailed = (errors: ValidationError[]): HttpException =>
  apiError(HttpStatus.BAD_REQUEST, [VALIDATION_FAILED], {
    message: messagesOf(errors).join(', '),
    details: { fields: refusedFields(errors) },
  });
