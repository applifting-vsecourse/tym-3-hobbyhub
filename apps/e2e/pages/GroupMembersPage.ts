import type { Locator, Page } from '@playwright/test';
import { DecisionSheet } from './DecisionSheet.ts';

/** The admins' page of a group: who asks to join and who is in. */
export class GroupMembersPage {
  readonly people: Locator;
  private readonly tabs: Locator;
  private readonly decision: DecisionSheet;

  constructor(page: Page) {
    this.people = page.getByRole('main').getByRole('listitem');
    this.tabs = page.getByRole('navigation', { name: 'Členové a žádosti' });
    this.decision = new DecisionSheet(page);
  }

  requestOf(nickname: string): Locator {
    return this.decision.requestOf(nickname);
  }

  approve(nickname: string): Promise<void> {
    return this.decision.approve(nickname);
  }

  reject(nickname: string, message: string): Promise<void> {
    return this.decision.reject(nickname, message);
  }

  async showMembers(): Promise<void> {
    await this.tabs.getByRole('link', { name: /^Členové/ }).click();
  }
}
