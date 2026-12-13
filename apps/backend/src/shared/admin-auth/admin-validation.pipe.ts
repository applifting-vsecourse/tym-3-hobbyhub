import { apiValidationPipe } from '@/shared/http/api-validation-pipe';

// Every `/api/admin/*` controller; its own file so a DTO spec validates
// exactly what the endpoints do.
export const adminValidationPipe = apiValidationPipe();
