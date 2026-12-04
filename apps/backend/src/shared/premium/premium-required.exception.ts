import { BadRequestException } from '@nestjs/common';

// #301, ADR-0032: what a person without HobbyHub Premium may not do. Same body
// as a refused request to join, so the client reads the `violations` of both
// alike.
export const premiumRequiredException = (action: string): BadRequestException =>
  new BadRequestException({
    statusCode: 400,
    error: 'Bad Request',
    message: [`HobbyHub Premium is required for ${action}`],
    violations: ['PREMIUM_REQUIRED'],
  });
