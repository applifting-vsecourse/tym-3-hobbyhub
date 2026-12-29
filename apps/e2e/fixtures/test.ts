import { test as base, type BrowserContext } from '@playwright/test';
import {
  AccountFactory,
  type Account,
  type AccountOptions,
} from '../data/accounts.ts';
import { Database } from '../data/database.ts';
import { clientHeaders } from '../data/unique.ts';
import { simulateMapbox } from '../environment/mapbox.ts';
import { App } from '../pages/App.ts';

type WorkerFixtures = {
  database: Database;
  accountFactory: AccountFactory;
  /** Contextual data: the people of this worker, the same in all its tests. */
  organizer: Account;
  player: Account;
};

type TestFixtures = {
  /** An own person for a test that changes the account itself (buys premium). */
  createAccount: (role: string, options?: AccountOptions) => Promise<Account>;
  /** The app in its own browser window: signed in as the person, or as a visitor. */
  openApp: (account?: Account) => Promise<App>;
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  database: [
    // Playwright reads the needed fixtures from the pattern, so it stays even when empty.
    async ({}, use) => {
      const database = new Database();
      await use(database);
      await database.close();
    },
    { scope: 'worker' },
  ],

  accountFactory: [
    async ({ playwright, database }, use) => {
      await use(new AccountFactory(playwright.request, database));
    },
    { scope: 'worker' },
  ],

  organizer: [
    async ({ accountFactory }, use) => {
      const account = await accountFactory.create('organizer');
      await use(account);
      await account.api.close();
    },
    { scope: 'worker' },
  ],

  player: [
    async ({ accountFactory }, use) => {
      const account = await accountFactory.create('player');
      await use(account);
      await account.api.close();
    },
    { scope: 'worker' },
  ],

  // Scenario data end with the test, whether the test prepared them or made
  // them in the app. Automatic, so no test can forget it.
  createAccount: [
    async ({ accountFactory, database, organizer, player }, use) => {
      const own: Account[] = [];
      await use(async (role, options) => {
        const account = await accountFactory.create(role, options);
        own.push(account);
        return account;
      });
      const ownIds = own.map(({ id }) => id);
      await database.removeScenariosOf([organizer.id, player.id, ...ownIds]);
      await database.removeAccounts(ownIds);
      await Promise.all(own.map(({ api }) => api.close()));
    },
    { auto: true },
  ],

  // Asks for `createAccount` only for the order: the windows close first, then the data go.
  openApp: async ({ browser, createAccount: _createAccount }, use) => {
    const windows: BrowserContext[] = [];
    await use(async (account) => {
      const window = await browser.newContext({
        storageState: await account?.api.storageState(),
        extraHTTPHeaders: clientHeaders(),
      });
      windows.push(window);
      await simulateMapbox(window);
      return new App(await window.newPage());
    });
    await Promise.all(windows.map((window) => window.close()));
  },
});

export { expect } from '@playwright/test';
