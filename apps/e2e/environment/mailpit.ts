import { z } from 'zod';
import { environment } from './config.ts';

const searchSchema = z.object({
  messages: z.array(z.object({ ID: z.string() })),
});
const messageSchema = z.object({ Text: z.string() });

/** Every address of a run is in its own domain, so its mail is easy to find and remove. */
export const MAIL_DOMAIN = `run-${environment.runId.replace('_', '-')}.e2e.example.com`;

const searchUrl = (query: string): string =>
  `${environment.mailpit.url}/api/v1/search?query=${encodeURIComponent(query)}`;

/** The text of the newest e-mail for the address; null while none has arrived. */
export const newestMailTo = async (address: string): Promise<string | null> => {
  const found = searchSchema.parse(
    await (await fetch(searchUrl(`to:"${address}"`))).json(),
  );
  const newest = found.messages[0];
  if (!newest) return null;
  const message = messageSchema.parse(
    await (
      await fetch(`${environment.mailpit.url}/api/v1/message/${newest.ID}`)
    ).json(),
  );
  return message.Text;
};

export const deleteMailOfRun = async (): Promise<void> => {
  await fetch(searchUrl(`to:"${MAIL_DOMAIN}"`), { method: 'DELETE' });
};
