import { INestApplication } from '@nestjs/common';
import { toNodeHandler } from 'better-auth/node';
import * as cookieParser from 'cookie-parser';
import {
  ADMIN_AUTH,
  ADMIN_AUTH_BASE_PATH,
  AdminAuth,
} from './shared/admin-auth/providers/admin-auth.provider';
import { BetterAuth } from './shared/auth/providers/better-auth.provider';
import { Config } from './shared/config/config.service';
import { configureBodyLimits } from './shared/http/body-limits';

/**
 * Everything between the request and the controllers: CORS, cookies, both
 * BetterAuth instances, body limits and the `/api` prefix. `main.ts` and the
 * HTTP tests (#367) share it, so a test request goes the way a real one does.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get(Config);

  // Configure CORS - Allows cross-origin requests from specific origins
  app.enableCors({
    origin: [config.backendUrl, ...config.frontendOrigins],
    credentials: true,
  });

  // Setup cookie parser middleware
  app.use(cookieParser());

  const appInstance = app.getHttpAdapter().getInstance();
  const betterAuth = app.get<BetterAuth>('BetterAuth');
  // Express 5 (via NestJS 11) requires named wildcards — a bare `*` throws.
  appInstance.all('/api/auth/*splat', toNodeHandler(betterAuth));
  // ADR-0010, #238: the administrators' sign-in, a separate instance.
  const adminAuth = app.get<AdminAuth>(ADMIN_AUTH);
  appInstance.all(`${ADMIN_AUTH_BASE_PATH}/*splat`, toNodeHandler(adminAuth));
  configureBodyLimits(appInstance);

  // Configure API prefix for all routes
  app.setGlobalPrefix('api');
}
