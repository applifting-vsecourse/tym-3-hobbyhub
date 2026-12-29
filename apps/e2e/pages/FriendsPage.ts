import type { Locator, Page } from '@playwright/test';

export class FriendsPage {
  readonly friends: Locator;

  constructor(page: Page) {
    this.friends = page
      .getByRole('list', { name: 'Vaši přátelé' })
      .getByRole('listitem');
  }

  async openFriend(nickname: string): Promise<void> {
    await this.friends.getByRole('link', { name: nickname }).click();
  }
}
