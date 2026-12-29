import { aFriendship } from '../data/scenarios.ts';
import { unique } from '../data/unique.ts';
import { expect, test } from '../fixtures/test.ts';

test('uživatel najde přítele v seznamu a pošle mu zprávu', async ({
  openApp,
  organizer,
  player,
}) => {
  await aFriendship(player, organizer);
  const text = unique('Ahoj, jdeš v sobotu hrát?');
  const playerApp = await openApp(player);

  await playerApp.header.openHome();
  await playerApp.header.goTo('Přátelé');
  await expect(playerApp.friends.friends).toHaveCount(1);
  await playerApp.friends.openFriend(organizer.nickname);
  await expect(playerApp.profile.nickname).toHaveText(organizer.nickname);
  await playerApp.profile.writeMessage();
  await playerApp.chat.send(text);
  await expect(
    playerApp.chat.conversationWith(organizer.nickname),
  ).toContainText(text);

  const friendApp = await openApp(organizer);
  await friendApp.header.openHome();
  await friendApp.chat.openConversationWith(player.nickname);
  await expect(friendApp.chat.conversationWith(player.nickname)).toContainText(
    text,
  );
});
