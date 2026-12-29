import type { Locator, Page } from '@playwright/test';

export class GroupDetailPage {
  readonly name: Locator;
  readonly content: Locator;
  /** One's own place in the group: a member, waiting, rejected, or the way in. */
  readonly membership: Locator;
  /** Shown once the server has taken the request. */
  readonly requestSent: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.name = page.getByRole('heading', { level: 1 });
    this.content = page.getByRole('main');
    this.membership = page.getByRole('complementary', { name: 'Členství' });
    this.requestSent = page.getByRole('dialog', { name: 'Žádost odeslána' });
  }

  async open({ id }: { id: string }): Promise<void> {
    await this.page.goto(`/groups/${id}`);
  }

  async askToJoin(message: string): Promise<void> {
    await this.membership
      .getByRole('button', { name: 'Požádat o členství' })
      .click();
    const sheet = this.page.getByRole('dialog', { name: 'Žádost o členství' });
    await sheet.getByLabel('Zpráva organizátorovi (nepovinné)').fill(message);
    await sheet.getByRole('button', { name: 'Odeslat žádost' }).click();
  }
}
