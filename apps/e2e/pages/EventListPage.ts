import type { Locator, Page } from '@playwright/test';
import { pickActivity } from './fields.ts';

export class EventListPage {
  readonly heading: Locator;
  private readonly page: Page;
  private readonly results: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Akce', level: 1 });
    this.results = page
      .getByRole('main')
      .getByRole('listitem')
      .getByRole('link')
      .filter({ has: page.getByRole('heading') });
  }

  async open(): Promise<void> {
    await this.page.goto('/events');
  }

  async search(text: string): Promise<void> {
    await this.page.getByRole('searchbox', { name: 'Hledat akce' }).fill(text);
  }

  async filterByActivity(activity: string): Promise<void> {
    await pickActivity(this.page, 'Aktivita', activity);
    await this.page.keyboard.press('Escape');
    await this.page.getByRole('button', { name: 'Použít' }).click();
  }

  /**
   * Names of the listed events that have the text in them. A test asks for its
   * own unique text, so events of tests running beside it do not count.
   */
  namesWith(text: string): Locator {
    return this.results.getByRole('heading', { name: text });
  }

  async openEvent(title: string): Promise<void> {
    await this.results
      .filter({ has: this.page.getByRole('heading', { name: title }) })
      .click();
  }
}
