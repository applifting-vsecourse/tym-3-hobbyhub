import type { Locator, Page } from '@playwright/test';

/** The messages panel floating over every page. */
export class Chat {
  private readonly page: Page;
  private readonly panel: Locator;

  constructor(page: Page) {
    this.page = page;
    this.panel = page.getByRole('dialog', { name: 'Zprávy' });
  }

  async openConversationWith(nickname: string): Promise<void> {
    await this.page.getByRole('button', { name: /^Zprávy/ }).click();
    await this.panel.getByRole('button', { name: nickname }).click();
  }

  async send(text: string): Promise<void> {
    await this.panel.getByRole('textbox', { name: 'Zpráva' }).fill(text);
    await this.panel.getByRole('button', { name: 'Odeslat zprávu' }).click();
  }

  conversationWith(nickname: string): Locator {
    return this.panel.getByRole('log', { name: `Konverzace s ${nickname}` });
  }
}
