import type { Locator, Page } from '@playwright/test';
import { pickActivity } from './fields.ts';

export class EventListPage {
  readonly heading: Locator;
  /** What the list shows now, narrowed down by the search and the filters. */
  readonly results: Locator;
  private readonly page: Page;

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

  async openEvent(title: string): Promise<void> {
    await this.results
      .filter({ has: this.page.getByRole('heading', { name: title }) })
      .click();
  }
}
