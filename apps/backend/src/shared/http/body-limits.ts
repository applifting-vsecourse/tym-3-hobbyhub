import * as express from 'express';

type JsonParserHost = Pick<express.Express, 'use'>;

/**
 * How big a JSON body each route takes. The first parser to read a body wins,
 * so the roomier ones go before the default.
 *
 * - `/api/profile`, `/api/onboarding`: the profile photo and cover as base64
 *   data URLs (a 2 MB picture is ~2.8 MB, and both can come in one request).
 * - `/api/events`: the photo of an event, one picture a request (#319).
 * - everything else keeps Express's default (100 kB).
 */
export function configureBodyLimits(app: JsonParserHost): void {
  app.use(['/api/profile', '/api/onboarding'], express.json({ limit: '8mb' }));
  app.use('/api/events', express.json({ limit: '4mb' }));
  app.use(express.json());
}
