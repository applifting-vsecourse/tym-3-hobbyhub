import {
  applyDecorators,
  createParamDecorator,
  ExecutionContext,
} from '@nestjs/common';
import { ApiHeader } from '@nestjs/swagger';
import type { Request } from 'express';

// #301, ADR-0035: the secret of a private event's invite link. A header, not a
// query parameter, so it stays out of the logs of requested addresses.
export const EVENT_INVITE_HEADER = 'x-event-invite';

/** The invite link the request came with, if any. Never trusted as it is. */
export const EventInvite = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string | undefined => {
    const { headers } = context.switchToHttp().getRequest<Request>();
    const value = headers[EVENT_INVITE_HEADER];
    return typeof value === 'string' && value !== '' ? value : undefined;
  },
);

/** The header in the API docs of an endpoint that takes `@EventInvite()`. */
export const ApiEventInvite = (): MethodDecorator =>
  applyDecorators(
    ApiHeader({
      name: 'X-Event-Invite',
      required: false,
      description: 'Token of the invite link of a private event (#301)',
    }),
  );
