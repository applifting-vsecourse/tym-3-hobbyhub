import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Config } from '@/shared/config/config.service';
import { EMAIL_TOPICS, EmailTopic } from '@/shared/unsubscribe/email-topics';

// ADR-0061: the signed link that switches the e-mails of one topic off without
// signing in. Shared, because the notification module puts it in the e-mail
// and the outbox (core) in the headers of the same e-mail.

/** Whom the link unsubscribes, and from what. */
export type Unsubscription = { userId: string; topic: EmailTopic };

type Secrets = Pick<Config, 'betterAuthSecret'>;

// A key of its own derived from the server's secret, so a signature made here
// is worth nothing where BetterAuth signs with the same secret, nor the other
// way round.
const signatureOf = (payload: string, { betterAuthSecret }: Secrets): Buffer =>
  createHmac(
    'sha256',
    createHmac('sha256', betterAuthSecret)
      .update('hobbyhub:email-unsubscribe:v1')
      .digest(),
  )
    .update(payload)
    .digest();

/** Never expires: an e-mail a year old must still unsubscribe. */
export const unsubscribeTokenOf = (
  { userId, topic }: Unsubscription,
  secrets: Secrets,
): string => {
  const payload = Buffer.from(JSON.stringify([userId, topic])).toString(
    'base64url',
  );
  return `${payload}.${signatureOf(payload, secrets).toString('base64url')}`;
};

const isTopic = (value: string): value is EmailTopic =>
  (EMAIL_TOPICS as readonly string[]).includes(value);

/** Null for a token this server did not sign, or of a topic that is gone. */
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
  const [userId, topic] = JSON.parse(
    Buffer.from(payload, 'base64url').toString(),
  ) as [string, string];
  return isTopic(topic) ? { userId, topic } : null;
};

/**
 * The page the link in the e-mail opens. It only asks: mail scanners open
 * links ahead of the reader, so nothing may change before the button. The topic
 * is there for the page to name; what is switched off says only the token.
 */
export const unsubscribePageUrl = (
  topic: EmailTopic,
  token: string,
  { frontendUrl }: Pick<Config, 'frontendUrl'>,
): string => `${frontendUrl}/unsubscribe?topic=${topic}&token=${token}`;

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
