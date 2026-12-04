import { ValidationPipe } from '@nestjs/common';

// Its own file so the DTO spec validates exactly what the endpoints do.
export const mockPaymentGatewayValidationPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
