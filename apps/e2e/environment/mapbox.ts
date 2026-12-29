import type { BrowserContext, Route } from '@playwright/test';
import { address } from '../data/reference.ts';

// Mapbox is not ours, so the tests never reach it: the geocoder knows one
// address and the map is an empty one.

/** Shaped like a public token, which is all the map checks before asking the server. */
export const MAPBOX_TEST_TOKEN = `pk.${Buffer.from('{"u":"e2e"}').toString('base64url')}.e2e`;

const geocoderAnswer = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {
        feature_type: 'address',
        name: address.street,
        full_address: address.label,
        context: {
          address: { name: address.street },
          postcode: { name: address.postalCode },
          place: { name: address.city },
          country: { name: address.country },
        },
        coordinates: {
          latitude: address.latitude,
          longitude: address.longitude,
        },
      },
    },
  ],
};

const emptyStyle = { version: 8, sources: {}, layers: [] };

const answerFor = (pathname: string): unknown => {
  if (pathname.startsWith('/search/geocode/')) return geocoderAnswer;
  if (pathname.startsWith('/styles/')) return emptyStyle;
  return {};
};

const fulfill = (route: Route): Promise<void> =>
  route.fulfill({
    json: answerFor(new URL(route.request().url()).pathname),
    headers: { 'access-control-allow-origin': '*' },
  });

export const simulateMapbox = (context: BrowserContext): Promise<unknown> =>
  context.route((url) => url.hostname.endsWith('.mapbox.com'), fulfill);
