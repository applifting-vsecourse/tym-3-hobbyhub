import { apiError } from '@/shared/http/api-error';
import { HttpException, HttpStatus } from '@nestjs/common';

// #301, ADR-0032: what a person without HobbyHub Premium may not do. The code
// PREMIUM_REQUIRED, like any refusal (#374).
export const premiumRequiredException = (action: string): HttpException =>
  apiError(HttpStatus.BAD_REQUEST, ['PREMIUM_REQUIRED'], {
    message: `HobbyHub Premium is required for ${action}`,
  });
