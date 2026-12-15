import { ALLOW_WITHOUT_MFA } from '@/shared/admin-auth/decorators/allow-without-mfa.decorator';
import {
  AdminAuth,
  InjectAdminAuth,
} from '@/shared/admin-auth/providers/admin-auth.provider';
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { fromNodeHeaders } from 'better-auth/node';

// Every `/api/admin/*` route. Reads only the admin cookie: a user signed in to
// the app gets 401 here like a visitor. The session goes to
// `request.adminSession`, never to `request.session`, so `@User()` cannot
// mistake an administrator for a user.
//
// ADR-0046: signed in with the password alone, an administrator without MFA
// gets 403 MFA_REQUIRED everywhere but `@AllowWithoutMfa()` routes, until
// the setup is confirmed with the first code.
@Injectable()
export class AdministratorGuard implements CanActivate {
  constructor(
    @InjectAdminAuth private readonly adminAuth: AdminAuth,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const session = await this.adminAuth.api.getSession({
      headers: fromNodeHeaders(request.headers),
    });
    if (!session) throw new UnauthorizedException();

    const allowWithoutMfa = this.reflector.getAllAndOverride<boolean>(
      ALLOW_WITHOUT_MFA,
      [context.getHandler(), context.getClass()],
    );
    if (!session.user.twoFactorEnabled && !allowWithoutMfa) {
      throw new ForbiddenException({
        statusCode: 403,
        error: 'Forbidden',
        message: 'Set up two-factor authentication first',
        code: 'MFA_REQUIRED',
      });
    }

    request.adminSession = session;
    return true;
  }
}
