import { activities, address } from '../data/reference.ts';
import { anEvent, aParticipationRequest } from '../data/scenarios.ts';
import { unique } from '../data/unique.ts';
import { expect, test } from '../fixtures/test.ts';

test('uživatel vytvoří akci a ostatní ji najdou', async ({
  openApp,
  organizer,
  player,
}) => {
  const title = unique('Večerní tenis');
  const nextYear = new Date().getFullYear() + 1;
  const organizerApp = await openApp(organizer);

  await organizerApp.header.openHome();
  await organizerApp.eventForm.openFromHeader();
  await organizerApp.eventForm.publish({
    activity: activities.tennis,
    title,
    date: `${nextYear}-06-15`,
    time: '18:00',
    address: address.label,
    minimum: 2,
    maximum: 6,
    description: 'Hrajeme na antuce, rakety půjčíme.',
  });
  await expect(organizerApp.event.title).toHaveText(title);
  await expect(organizerApp.event.roster).toContainText('Tuto akci pořádáš.');

  const playerApp = await openApp(player);
  await playerApp.events.open();
  await playerApp.events.search(title);
  await expect(playerApp.events.results).toHaveCount(1);
  await playerApp.events.openEvent(title);

  await expect(playerApp.event.title).toHaveText(title);
  await expect(playerApp.event.content).toContainText(`15. 6. ${nextYear}`);
  await expect(playerApp.event.content).toContainText('18:00');
  await expect(playerApp.event.content).toContainText(
    'Hrajeme na antuce, rakety půjčíme.',
  );
  await expect(playerApp.event.content).toContainText(address.city);
  await expect(playerApp.event.roster).toContainText('0 z 6 míst');
  await expect(playerApp.event.roster).toContainText(organizer.nickname);
});

test('uživatel vyhledá akci a požádá v jejím detailu o účast', async ({
  openApp,
  organizer,
  player,
}) => {
  const name = unique('Turnaj');
  const tennis = await anEvent({
    organizer,
    activity: activities.tennis,
    title: `${name} tenis`,
  });
  await anEvent({
    organizer,
    activity: activities.football,
    title: `${name} fotbal`,
  });
  const playerApp = await openApp(player);

  await test.step('fulltext a filtr nechají jen hledanou akci', async () => {
    await playerApp.events.open();
    await playerApp.events.search(name);
    await expect(playerApp.events.results).toHaveCount(2);
    await playerApp.events.filterByActivity(activities.tennis);
    await expect(playerApp.events.results).toHaveCount(1);
  });

  await playerApp.events.openEvent(tennis.title);
  await playerApp.event.askToJoin('Hraju třetím rokem.');
  await expect(playerApp.event.requestSent).toBeVisible();
  // Loaded again, so it is the server that says so.
  await playerApp.event.open(tennis);
  await expect(playerApp.event.roster).toContainText('Čeká na schválení');

  await test.step('organizátor má žádost před sebou', async () => {
    const organizerApp = await openApp(organizer);
    await organizerApp.header.openHome();
    await organizerApp.header.openNotification(player.nickname, tennis.title);
    await expect(organizerApp.eventRequests.pending).toContainText(
      player.nickname,
    );
    await expect(organizerApp.eventRequests.pending).toContainText(
      'Hraju třetím rokem.',
    );
  });
});

test('organizátor schválí žádost o účast z notifikace', async ({
  openApp,
  organizer,
  player,
}) => {
  const event = await anEvent({ organizer });
  await aParticipationRequest({ event, applicant: player });
  const organizerApp = await openApp(organizer);

  await organizerApp.header.openHome();
  await organizerApp.header.openNotification(player.nickname, event.title);
  await organizerApp.eventRequests.approve(player.nickname);

  await expect(organizerApp.eventRequests.pending).not.toContainText(
    player.nickname,
  );
  await organizerApp.eventRequests.showParticipants();
  await expect(organizerApp.eventRequests.coming).toContainText(
    player.nickname,
  );

  const playerApp = await openApp(player);
  await playerApp.event.open(event);
  await expect(playerApp.event.roster).toContainText(
    'Organizátor tvou účast schválil.',
  );
  await expect(playerApp.event.roster).toContainText('2 z 4 míst');
});

test('organizátor zamítne žádost o účast z notifikace', async ({
  openApp,
  organizer,
  player,
}) => {
  const event = await anEvent({ organizer });
  await aParticipationRequest({ event, applicant: player });
  const organizerApp = await openApp(organizer);

  await organizerApp.header.openHome();
  await organizerApp.header.openNotification(player.nickname, event.title);
  await organizerApp.eventRequests.reject(
    player.nickname,
    'Hledáme pokročilejší hráče.',
  );

  await expect(organizerApp.eventRequests.rejected).toContainText(
    player.nickname,
  );
  await organizerApp.eventRequests.showParticipants();
  await expect(organizerApp.eventRequests.coming).toContainText(
    'Zatím tu nikdo není.',
  );
  await expect(organizerApp.eventRequests.coming).not.toContainText(
    player.nickname,
  );

  const playerApp = await openApp(player);
  await playerApp.event.open(event);
  await expect(playerApp.event.roster).toContainText(
    'Organizátor tvou žádost zamítl',
  );
  await expect(playerApp.event.roster).toContainText(
    'Hledáme pokročilejší hráče.',
  );
  await expect(playerApp.event.roster).toContainText('1 z 4 míst');
});
