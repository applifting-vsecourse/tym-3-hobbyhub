import { apiValidationPipe } from '@/shared/http/api-validation-pipe';

// Its own file so the DTO specs validate exactly what the endpoints do,
// without loading the controller and its auth dependencies.
export const membershipRequestsValidationPipe = apiValidationPipe();
