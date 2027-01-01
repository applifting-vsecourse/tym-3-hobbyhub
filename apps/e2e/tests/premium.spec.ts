import { activities } from '../data/reference.ts';
import { anEvent } from '../data/scenarios.ts';
import { expect, test } from '../fixtures/test.ts';

const CARD_THAT_PAYS = '4242 4242 4242 4242';

test('uživatel bez premia si ho při propagaci koupí a akci propaguje', async ({
  openApp,
  createAccount,
}) => {
  const host = await createAccount('poradatel');
  const fan = await createAccount('fanousek', { likes: activities.tennis });
  const event = await anEvent({ organizer: host, activity: activities.tennis });
  const hostApp = await openApp(host);

  await test.step('místo propagace dostane nabídku premia a koupí ho', async () => {
    await hostApp.event.open(event);
    await hostApp.event.openBoost();
    await expect(hostApp.promotion.choice).toContainText(
      'Je to součást HobbyHub Premium',
    );
    await hostApp.promotion.subscribe();
    await hostApp.paymentGateway.payWithCard(CARD_THAT_PAYS);
    await expect(hostApp.premium.welcome).toContainText(host.nickname);
    await hostApp.premium.continueFromWelcome();
  });

  await test.step('vrátí se k akci a propaguje ji', async () => {
    await expect(hostApp.promotion.choice).toContainText('vám zbývají 3 ze 3');
    await hostApp.promotion.choosePromotion();
    await hostApp.promotion.confirm();
    await expect(hostApp.promotion.confirmation).toContainText(
      'dostalo pozvánku na vaši akci',
    );
    await hostApp.event.open(event);
    await expect(hostApp.event.content).toContainText(
      'Tahle akce dostává péči navíc',
    );
  });

  await test.step('pozvánka dorazí člověku z okolí, který hraje tenis', async () => {
    const fanApp = await openApp(fan);
    await fanApp.header.openHome();
    await fanApp.header.openNotification('Propagovaná akce', event.title);
    await expect(fanApp.event.title).toHaveText(event.title);
    await expect(fanApp.event.content).toContainText('Propagovaná akce');
  });

  await test.step('premium je zaplacené', async () => {
    await hostApp.premium.open();
    await expect(hostApp.premium.content).toContainText('Aktivní');
    await expect(hostApp.premium.content).toContainText('Předplatné na měsíc');
  });
});
