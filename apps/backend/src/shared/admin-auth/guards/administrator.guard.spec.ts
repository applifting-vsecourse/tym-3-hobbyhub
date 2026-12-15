import { AdminAuth } from '@/shared/admin-auth/providers/admin-auth.provider';
import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AdministratorGuard } from './administrator.guard';

const contextFor = (request: Record<string, unknown>): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => undefined,
    getClass: () => undefined,
  }) as unknown as ExecutionContext;

const adminAuthWith = (session: unknown): AdminAuth =>
  ({ api: { getSession: jest.fn().mockResolvedValue(session) } }) as never;

const reflectorAllowing = (allowWithoutMfa: boolean): Reflector =>
  ({
    getAllAndOverride: jest.fn().mockReturnValue(allowWithoutMfa),
  }) as never;

const aSession = (twoFactorEnabled: boolean): unknown => ({
  user: { id: 'a1', email: 'a@example.com', name: 'A', twoFactorEnabled },
});

describe('AdministratorGuard', () => {
  it('refuses a request without an admin session', async () => {
    const guard = new AdministratorGuard(
      adminAuthWith(null),
      reflectorAllowing(true),
    );

    await expect(
      guard.canActivate(contextFor({ headers: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('puts the admin session apart from the user one', async () => {
    const session = aSession(true);
    const request: Record<string, unknown> = { headers: {} };
    const guard = new AdministratorGuard(
      adminAuthWith(session),
      reflectorAllowing(false),
    );

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request.adminSession).toBe(session);
    expect(request.session).toBeUndefined();
  });

  // ADR-0046.
  it('refuses an administrator without MFA with MFA_REQUIRED', async () => {
    const guard = new AdministratorGuard(
      adminAuthWith(aSession(false)),
      reflectorAllowing(false),
    );

    const error: unknown = await guard
      .canActivate(contextFor({ headers: {} }))
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ForbiddenException);
    expect((error as ForbiddenException).getResponse()).toMatchObject({
      code: 'MFA_REQUIRED',
    });
  });

  it('lets an administrator without MFA through where the route allows it', async () => {
    const guard = new AdministratorGuard(
      adminAuthWith(aSession(false)),
      reflectorAllowing(true),
    );

    await expect(guard.canActivate(contextFor({ headers: {} }))).resolves.toBe(
      true,
    );
  });
});
