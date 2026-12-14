import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { codeOfStatus, type ApiErrorBody } from './api-error';

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * #374: the body of a failure in the one shape, whatever was thrown. What
 * `apiError()` made passes through; a bare `NotFoundException('…')` gets the
 * code of its status (`NOT_FOUND`), and its sentence becomes the `message`.
 */
export function apiErrorBodyOf(exception: HttpException): ApiErrorBody {
  const status = exception.getStatus();
  const response: unknown = exception.getResponse();
  const body = isRecord(response) ? response : {};

  const named = typeof body.code === 'string' ? [body.code] : [];
  const listed = isStringArray(body.violations) ? body.violations : [];
  const violations = [...new Set([...named, ...listed])];
  if (violations.length === 0) violations.push(codeOfStatus(status));

  const message =
    typeof response === 'string'
      ? response
      : isStringArray(body.message)
        ? body.message.join(', ')
        : typeof body.message === 'string'
          ? body.message
          : exception.message;

  return {
    statusCode: status,
    code: violations[0],
    violations,
    message,
    ...(isRecord(body.details) ? { details: body.details } : {}),
  };
}

/**
 * The status of a client's mistake another library threw without Nest's
 * class: body-parser's 413 for a body over the limit, its 400 for broken
 * JSON. Null for anything else, which is a crash.
 */
export function clientErrorStatusOf(exception: unknown): number | null {
  if (typeof exception !== 'object' || exception === null) return null;
  const { statusCode, status } = exception as Record<string, unknown>;
  const given = typeof statusCode === 'number' ? statusCode : status;
  return typeof given === 'number' && given >= 400 && given < 500
    ? given
    : null;
}

/** Every failure of the API answers with {@link ApiErrorBody}. */
@Catch()
export class ApiErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    if (response.headersSent) return;

    if (exception instanceof HttpException) {
      const body = apiErrorBodyOf(exception);
      response.status(body.statusCode).json(body);
      return;
    }

    const clientStatus = clientErrorStatusOf(exception);
    if (clientStatus !== null) {
      const code = codeOfStatus(clientStatus);
      response.status(clientStatus).json({
        statusCode: clientStatus,
        code,
        violations: [code],
        message: exception instanceof Error ? exception.message : code,
      } satisfies ApiErrorBody);
      return;
    }

    // A bug or a database that is down: the details stay in the log.
    this.logger.error(
      exception instanceof Error ? exception.message : String(exception),
      exception instanceof Error ? exception.stack : undefined,
    );
    const status = HttpStatus.INTERNAL_SERVER_ERROR;
    const code = codeOfStatus(status);
    response.status(status).json({
      statusCode: status,
      code,
      violations: [code],
      message: 'Internal server error',
    } satisfies ApiErrorBody);
  }
}
