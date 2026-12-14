import { ValidationPipe } from '@nestjs/common';
import { validationFailed } from './api-error';

/**
 * The `ValidationPipe` of every module: unknown fields refused, the body
 * transformed into its DTO, and a refusal answered as `VALIDATION_FAILED`
 * (#374). Each module keeps it in its own file, so the DTO spec validates
 * exactly what the endpoints do.
 */
export const apiValidationPipe = (): ValidationPipe =>
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: validationFailed,
  });
