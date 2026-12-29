import type { Locator, Page } from '@playwright/test';
import { DecisionSheet } from './DecisionSheet.ts';

/** The organizer's page of an event: who asks to come and who is coming. */
export class EventRequestsPage {
  readonly pending: Locator;
  readonly rejected: Locator;
  readonly coming: Locator;
  private readonly tabs: Locator;
  private readonly decision: DecisionSheet;

  constructor(page: Page) {
    this.pending = page.getByRole('region', { name: /^Čekající/ });
    this.rejected = page.getByRole('region', { name: /^Zamítnuté/ });
    this.coming = page.getByRole('region', { name: /^Přijdou/ });
    this.tabs = page.getByRole('navigation', { name: 'Žádosti a účastníci' });
    this.decision = new DecisionSheet(page);
  }

  approve(nickname: string): Promise<void> {
    return this.decision.approve(nickname);
  }

  reject(nickname: string, message: string): Promise<void> {
    return this.decision.reject(nickname, message);
  }

  async showParticipants(): Promise<void> {
    await this.tabs.getByRole('link', { name: /^Účastníci/ }).click();
  }
}
