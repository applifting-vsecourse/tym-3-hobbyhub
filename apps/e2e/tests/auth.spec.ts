import { newCredentials } from '../data/accounts.ts';
import { verificationLinkFor } from '../data/mailbox.ts';
import { activities, address } from '../data/reference.ts';
import { expect, test } from '../fixtures/test.ts';

test('uživatel se přihlásí', async ({ openApp, player }) => {
  const app = await openApp();

  await app.login.open();
  await app.login.signIn(player);

  await app.header.openProfile();
  await expect(app.profile.nickname).toHaveText(player.nickname);
});

test('uživatel se zaregistruje, ověří e-mail a přihlásí se novým účtem', async ({
  openApp,
}) => {
  const newcomer = newCredentials('novacek');
  const app = await openApp();

  await test.step('vyplní registraci a úvodní nastavení', async () => {
    await app.signUp.open();
    await app.signUp.signUp({ ...newcomer, birthYear: 1995, gender: 'Žena' });
    await expect(app.onboarding.title).toHaveText('Co tě baví?');
    await app.onboarding.chooseActivities(Object.values(activities));
    await app.onboarding.chooseAddress(address.label);
    await app.onboarding.introduceAs('Hraju rok, ráda zkusím nové aktivity.');
    await app.onboarding.openAllEvents();
    await expect(app.events.heading).toBeVisible();
  });

  await test.step('potvrdí e-mail odkazem ze zprávy', async () => {
    await app.verifyEmail.openLink(await verificationLinkFor(newcomer.email));
    await expect(app.verifyEmail.title).toHaveText('E-mail je ověřený');
  });

  await test.step('účet funguje i v jiném prohlížeči', async () => {
    const elsewhere = await openApp();
    await elsewhere.login.open();
    await elsewhere.login.signIn(newcomer);
    await elsewhere.header.openProfile();
    await expect(elsewhere.profile.nickname).toHaveText(newcomer.nickname);
    await expect(elsewhere.profile.content).toContainText(activities.tennis);
    await expect(elsewhere.profile.content).toContainText(
      'Hraju rok, ráda zkusím nové aktivity.',
    );
  });
});
