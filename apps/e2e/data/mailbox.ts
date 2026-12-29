import { expect } from '@playwright/test';
import { newestMailTo } from '../environment/mailpit.ts';

/** Waits for the "verify your e-mail" message and gives its link. */
export const verificationLinkFor = async (email: string): Promise<string> => {
  let link: string | undefined;
  await expect(async () => {
    const mail = await newestMailTo(email);
    link = mail?.match(/https?:\/\/\S+\/verify-email\S+/)?.[0];
    expect(link, `a verification e-mail for ${email}`).toBeDefined();
  }).toPass({ timeout: 15_000 });
  return link as string;
};
