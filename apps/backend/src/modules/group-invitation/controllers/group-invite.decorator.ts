import {
  applyDecorators,
  createParamDecorator,
  ExecutionContext,
} from '@nestjs/common';
import { ApiHeader } from '@nestjs/swagger';
import type { Request } from 'express';

// #296, ADR-0037: the secret of a personal invitation's link. A header, not a
// query parameter, so it stays out of the logs of requested addresses.
export const GROUP_INVITE_HEADER = 'x-group-invite';

/** The invitation link the request came with, if any. Never trusted as it is. */
export const GroupInvite = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string | undefined => {
    const { headers } = context.switchToHttp().getRequest<Request>();
    const value = headers[GROUP_INVITE_HEADER];
    return typeof value === 'string' && value !== '' ? value : undefined;
  },
);

/** The header in the API docs of an endpoint that takes `@GroupInvite()`. */
export const ApiGroupInvite = (): MethodDecorator =>
  applyDecorators(
    ApiHeader({
      name: 'X-Group-Invite',
      required: false,
      description:
        "Token of a personal invitation's link (#296); without it, the invitation waiting for the user's own address",
    }),
  );
