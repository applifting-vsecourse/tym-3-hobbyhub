import { apiValidationPipe } from '@/shared/http/api-validation-pipe';

// Its own file so the DTO spec validates exactly what the endpoints do.
export const mockPaymentGatewayValidationPipe = apiValidationPipe();
