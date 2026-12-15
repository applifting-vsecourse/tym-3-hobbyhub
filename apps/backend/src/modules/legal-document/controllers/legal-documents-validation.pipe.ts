import { apiValidationPipe } from '@/shared/http/api-validation-pipe';

// Its own file so the DTO spec validates exactly what the endpoint does.
export const legalDocumentsValidationPipe = apiValidationPipe();
