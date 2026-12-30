import { activities, address } from '../data/reference.ts';
import { aGroup, aMembershipRequest } from '../data/scenarios.ts';
import { unique } from '../data/unique.ts';
import { expect, test } from '../fixtures/test.ts';

test('uživatel vytvoří skupinu a ostatní ji najdou', async ({
  openApp,
  createAccount,
  organizer,
  player,
}) => {
  const series = unique('Volejbalisté');
  const name = `${series} pokročilí`;
  // Somebody else's: without premium the organizer may found only one.
  await aGroup({
    owner: await createAccount('zakladatel'),
    name: `${series} začátečníci`,
  });
  const organizerApp = await openApp(organizer);

  await organizerApp.header.openHome();
  await organizerApp.header.goTo('Skupiny');
  await organizerApp.groups.startNewGroup();
  await organizerApp.groupForm.create({
    name,
    activity: activities.volleyball,
    address: address.label,
    approval: 'Na schválení',
    description: 'Hrajeme každý čtvrtek, nováčci vítáni.',
  });
  await expect(organizerApp.group.name).toHaveText(name);
  await expect(organizerApp.group.membership).toContainText(
    'Jste organizátorem',
  );

  const playerApp = await openApp(player);
  await playerApp.groups.open();
  await playerApp.groups.search(series);
  await expect(playerApp.groups.namesWith(series)).toHaveCount(2);
  await playerApp.groups.search(name);
  await expect(playerApp.groups.namesWith(series)).toHaveText([name]);
  await playerApp.groups.openGroup(name);

  await expect(playerApp.group.name).toHaveText(name);
  await expect(playerApp.group.content).toContainText(activities.volleyball);
  await expect(playerApp.group.content).toContainText('Na schválení');
  await expect(playerApp.group.content).toContainText(
    'Hrajeme každý čtvrtek, nováčci vítáni.',
  );
});

test('uživatel vyhledá skupinu a požádá v jejím detailu o členství', async ({
  openApp,
  createAccount,
  organizer,
  player,
}) => {
  const series = unique('Parta');
  const volleyball = await aGroup({
    owner: organizer,
    activity: activities.volleyball,
    name: `${series} dospělí volejbal`,
  });
  // One the filter has to leave out, and one the fulltext has to. Each has its
  // own owner: without premium a person may found only one.
  await aGroup({
    owner: await createAccount('fotbalista'),
    activity: activities.football,
    name: `${series} dospělí fotbal`,
  });
  const juniors = await aGroup({
    owner: await createAccount('trener'),
    activity: activities.volleyball,
    name: `${series} junioři volejbal`,
  });
  const playerApp = await openApp(player);

  await test.step('fulltext a filtr nechají jen hledanou skupinu', async () => {
    await playerApp.groups.open();
    const found = playerApp.groups.namesWith(series);
    await playerApp.groups.search(series);
    await expect(found).toHaveCount(3);
    await playerApp.groups.search(`${series} dospělí`);
    await expect(found).toHaveCount(2);
    await expect(playerApp.groups.namesWith(juniors.name)).toHaveCount(0);
    await playerApp.groups.filterByActivity(activities.volleyball);
    await expect(found).toHaveText([volleyball.name]);
  });

  await playerApp.groups.openGroup(volleyball.name);
  await playerApp.group.askToJoin('Hledám pravidelnou partu.');
  await expect(playerApp.group.requestSent).toBeVisible();
  // Loaded again, so it is the server that says so.
  await playerApp.group.open(volleyball);
  await expect(playerApp.group.membership).toContainText('Čeká na schválení');

  await test.step('správce skupiny má žádost před sebou', async () => {
    const organizerApp = await openApp(organizer);
    await organizerApp.header.openHome();
    await organizerApp.header.openNotification(
      player.nickname,
      volleyball.name,
    );
    await expect(
      organizerApp.groupMembers.requestOf(player.nickname),
    ).toContainText('Hledám pravidelnou partu.');
  });
});

test('správce skupiny schválí žádost o členství z notifikace', async ({
  openApp,
  organizer,
  player,
}) => {
  const group = await aGroup({ owner: organizer });
  await aMembershipRequest({ group, applicant: player });
  const organizerApp = await openApp(organizer);

  await organizerApp.header.openHome();
  await organizerApp.header.openNotification(player.nickname, group.name);
  await organizerApp.groupMembers.approve(player.nickname);

  await expect(
    organizerApp.groupMembers.requestOf(player.nickname),
  ).toHaveCount(0);
  await organizerApp.groupMembers.showMembers();
  await expect(
    organizerApp.groupMembers.people.filter({ hasText: player.nickname }),
  ).toBeVisible();

  const playerApp = await openApp(player);
  await playerApp.group.open(group);
  await expect(playerApp.group.membership).toContainText('Jste členem');
});

test('správce skupiny zamítne žádost o členství z notifikace', async ({
  openApp,
  organizer,
  player,
}) => {
  const group = await aGroup({ owner: organizer });
  await aMembershipRequest({ group, applicant: player });
  const organizerApp = await openApp(organizer);

  await organizerApp.header.openHome();
  await organizerApp.header.openNotification(player.nickname, group.name);
  await organizerApp.groupMembers.reject(
    player.nickname,
    'Skupina je teď plná.',
  );

  await expect(
    organizerApp.groupMembers.requestOf(player.nickname),
  ).toHaveCount(0);
  await organizerApp.groupMembers.showMembers();
  await expect(
    organizerApp.groupMembers.people.filter({ hasText: organizer.nickname }),
  ).toBeVisible();
  await expect(
    organizerApp.groupMembers.people.filter({ hasText: player.nickname }),
  ).toHaveCount(0);

  const playerApp = await openApp(player);
  await playerApp.group.open(group);
  await expect(playerApp.group.membership).toContainText(
    'Organizátor vaši žádost zamítl.',
  );
  await expect(playerApp.group.membership).toContainText(
    'Skupina je teď plná.',
  );
});
