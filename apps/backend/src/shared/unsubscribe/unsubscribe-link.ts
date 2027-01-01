import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Config } from '@/shared/config/config.service';

// ADR-0059: the signed link that turns one type of notification off without
// signing in. Shared, because the notification module puts it in the e-mail
// and the outbox (core) in the headers of the same e-mail.

/**
 * The types a person may switch off. Another one joins by being added here:
 * the settings, the link in the e-mail and the headers all read this list.
 */
export const SWITCHABLE_NOTIFICATION_TYPES = ['EVENT_PROMOTED'] as const;
export type SwitchableNotificationType =
  (typeof SWITCHABLE_NOTIFICATION_TYPES)[number];

export const isSwitchable = (
  type: string,
): type is SwitchableNotificationType =>
  (SWITCHABLE_NOTIFICATION_TYPES as readonly string[]).includes(type);

/** Whom the link unsubscribes, and from what. */
export type Unsubscription = {
  userId: string;
  type: SwitchableNotificationType;
};

type Secrets = Pick<Config, 'betterAuthSecret'>;

// A key of its own derived from the server's secret, so a signature made here
// is worth nothing where BetterAuth signs with the same secret, nor the other
// way round.
const signatureOf = (payload: string, { betterAuthSecret }: Secrets): Buffer =>
  createHmac(
    'sha256',
    createHmac('sha256', betterAuthSecret)
      .update('hobbyhub:notification-unsubscribe:v1')
      .digest(),
  )
    .update(payload)
    .digest();

/** Never expires: an e-mail a year old must still unsubscribe. */
export const unsubscribeTokenOf = (
  { userId, type }: Unsubscription,
  secrets: Secrets,
): string => {
  const payload = Buffer.from(JSON.stringify([userId, type])).toString(
    'base64url',
  );
  return `${payload}.${signatureOf(payload, secrets).toString('base64url')}`;
};

/** Null for a token this server did not sign, or of a type no longer switchable. */
export const readUnsubscribeToken = (
  token: string,
  secrets: Secrets,
): Unsubscription | null => {
  const [payload, signature, ...rest] = token.split('.');
  if (!payload || !signature || rest.length > 0) return null;
  const given = Buffer.from(signature, 'base64url');
  const expected = signatureOf(payload, secrets);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return null;
  }
  // Signed by us, so it has the shape `unsubscribeTokenOf` gave it.
  const [userId, type] = JSON.parse(
    Buffer.from(payload, 'base64url').toString(),
  ) as [string, string];
  return isSwitchable(type) ? { userId, type } : null;
};

/**
 * The page the link in the e-mail opens. It only asks: mail scanners open
 * links ahead of the reader, so nothing may change before the button.
 */
export const unsubscribePageUrl = (
  unsubscription: Unsubscription,
  config: Secrets & Pick<Config, 'frontendUrl'>,
): string =>
  `${config.frontendUrl}/unsubscribe?token=${unsubscribeTokenOf(unsubscription, config)}`;

/**
 * RFC 8058: the mail client's own "Unsubscribe" button, which POSTs to the
 * endpoint without opening the page.
 */
export const oneClickUnsubscribeHeaders = (
  unsubscription: Unsubscription,
  config: Secrets & Pick<Config, 'backendUrl'>,
): Record<string, string> => ({
  'List-Unsubscribe': `<${config.backendUrl}/api/notifications/unsubscribe?token=${unsubscribeTokenOf(unsubscription, config)}>`,
  'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
});
