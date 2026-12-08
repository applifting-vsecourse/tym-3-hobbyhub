import { SetMetadata } from '@nestjs/common';

export const ALLOW_WITHOUT_MFA = 'allowWithoutMfa';

/**
 * ADR-0046: a route an administrator may call before setting up MFA. Only
 * what the page that sets it up needs: who is signed in.
 */
export const AllowWithoutMfa = (): MethodDecorator & ClassDecorator =>
  SetMetadata(ALLOW_WITHOUT_MFA, true);
