import { randomBytes } from 'node:crypto';

/**
 * A name no other test of the run has, so tests running side by side find
 * only their own data: "Tenis" → "Tenis k3f9a1c2".
 */
export const unique = (name: string): string =>
  `${name} ${randomBytes(4).toString('hex')}`;

/**
 * An own IP address for every simulated client. The app limits sign-ins and
 * sign-ups per address, and a whole run comes from one machine.
 */
export const clientHeaders = (): Record<string, string> => ({
  'x-forwarded-for': ['10', ...randomBytes(3)].join('.'),
});
