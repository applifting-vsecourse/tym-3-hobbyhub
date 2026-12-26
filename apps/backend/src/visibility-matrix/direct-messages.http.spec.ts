// ADR-0049: the "Soukromé zprávy" table of docs/visibility-matrix/README.md
// over HTTP: a conversation exists only for its two people while they are
// friends; to anyone else, and to them once the friendship ends, it answers
// exactly like one that does not exist. On request:
//   DB_TESTS=1 pnpm backend test direct-messages.http
import 'dotenv/config';
import { friendPairOf } from '@/modules/friendship/domain/friendship';
import { createHttpTestApp, HttpTestApp, TestUser } from '@/test/http-test-app';
import type { Test } from 'supertest';

// React Email imports dynamically, which jest cannot; the sign-up's e-mail is
// none of these tests' business.
jest.mock('@/core/email/render', () => ({
  renderEmail: (): Promise<string> => Promise.resolve(''),
}));

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

const TEXT = 'Jdeš ve čtvrtek na florbal?';

describeDb('visibility matrix over HTTP: private messages', () => {
  let t: HttpTestApp;
  let jana: TestUser;
  let libor: TestUser;
  let stranger: TestUser;
  let asking: TestUser;

  const befriend = async (a: TestUser, b: TestUser): Promise<void> => {
    await t.prisma.friendship.create({ data: friendPairOf(a.id, b.id) });
  };
  const unfriend = async (a: TestUser, b: TestUser): Promise<void> => {
    await t.prisma.friendship.deleteMany({ where: friendPairOf(a.id, b.id) });
  };

  const as = (viewer: TestUser | undefined, call: Test): Test =>
    viewer ? call.set('cookie', viewer.cookie) : call;
  const overview = (viewer?: TestUser): Test =>
    as(viewer, t.http().get('/api/conversations'));
  const unread = (viewer?: TestUser): Test =>
    as(viewer, t.http().get('/api/conversations/unread-count'));
  const messagesWith = (friend: TestUser, viewer?: TestUser): Test =>
    as(viewer, t.http().get(`/api/conversations/${friend.id}/messages`));
  const writeTo = (friend: TestUser, viewer?: TestUser, body = 'Ahoj'): Test =>
    as(
      viewer,
      t.http().post(`/api/conversations/${friend.id}/messages`).send({ body }),
    );

  beforeAll(async () => {
    t = await createHttpTestApp();
    jana = await t.aSignedInUser('Jana');
    libor = await t.aSignedInUser('Libor');
    stranger = await t.aSignedInUser('Cizi');
    asking = await t.aSignedInUser('Zadatel');
    await befriend(jana, libor);
    await t.prisma.friendRequest.create({
      data: { senderId: asking.id, recipientId: jana.id, status: 'PENDING' },
    });
    const sent = await writeTo(jana, libor, TEXT);
    expect(sent.status).toBe(201);
  }, 60_000);

  afterAll(async () => {
    await t.close();
  });

  it('the two friends see the conversation, the text and the unread count', async () => {
    const list = await overview(jana);
    expect(list.status).toBe(200);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0]).toMatchObject({
      friend: { id: libor.id },
      lastMessage: { body: TEXT, isMine: false },
      unreadCount: 1,
    });
    expect((await unread(jana)).body).toEqual({ count: 1 });
    const page = await messagesWith(jana, libor);
    expect(page.status).toBe(200);
    expect(page.body.items.map((m: { body: string }) => m.body)).toEqual([
      TEXT,
    ]);
  });

  it('the sender never learns whether the friend read it', async () => {
    await as(jana, t.http().post(`/api/conversations/${libor.id}/read`));
    const list = await overview(libor);
    expect(Object.keys(list.body.items[0]).sort()).toEqual([
      'friend',
      'lastMessage',
      'unreadCount',
    ]);
    expect(Object.keys(list.body.items[0].lastMessage).sort()).toEqual([
      'body',
      'createdAt',
      'isMine',
    ]);
    const page = await messagesWith(jana, libor);
    expect(Object.keys(page.body.items[0]).sort()).toEqual([
      'body',
      'createdAt',
      'id',
      'reactions',
      'replyTo',
      'senderId',
    ]);
  });

  it('a reaction and a reply show to the two friends and to nobody else', async () => {
    const [message] = (await messagesWith(jana, libor)).body.items;
    const reactAs = (viewer: TestUser | undefined, friend: TestUser): Test =>
      as(
        viewer,
        t
          .http()
          .put(
            `/api/conversations/${friend.id}/messages/${message.id}/reaction`,
          )
          .send({ reaction: 'HEART' }),
      );
    const reply = (viewer: TestUser, friend: TestUser): Test =>
      as(
        viewer,
        t
          .http()
          .post(`/api/conversations/${friend.id}/messages`)
          .send({ body: 'Jdu', replyToId: message.id }),
      );

    expect((await reactAs(jana, libor)).status).toBe(200);
    const seen = (await messagesWith(jana, libor)).body.items[0];
    expect(seen.reactions).toEqual([{ userId: jana.id, reaction: 'HEART' }]);

    expect((await reply(jana, libor)).status).toBe(201);
    const [answer] = (await messagesWith(jana, libor)).body.items;
    expect(answer.replyTo).toEqual({
      id: message.id,
      senderId: libor.id,
      body: TEXT,
    });
    const again = await reply(jana, libor);
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('ALREADY_REPLIED');

    // Even a friend of one of them, who knows the id, learns nothing.
    expect((await reactAs(undefined, libor)).status).toBe(401);
    expect((await reactAs(stranger, jana)).status).toBe(404);
    await befriend(stranger, jana);
    try {
      expect((await reactAs(stranger, jana)).status).toBe(404);
      const stolen = await reply(stranger, jana);
      expect(stolen.status).toBe(404);
      expect(stolen.body.code).toBe('REPLY_TARGET_NOT_FOUND');
      expect(JSON.stringify(stolen.body)).not.toContain(TEXT);
    } finally {
      await unfriend(stranger, jana);
    }
  });

  it('a visitor gets nothing', async () => {
    for (const response of [
      await overview(),
      await unread(),
      await messagesWith(libor),
      await writeTo(libor),
    ]) {
      expect(response.status).toBe(401);
      expect(JSON.stringify(response.body)).not.toContain(TEXT);
    }
  });

  it.each([
    ['a signed-in stranger', (): TestUser => stranger],
    ['someone whose friend request waits', (): TestUser => asking],
  ])(
    '%s can neither read nor write: as if nothing were there',
    async (_role, viewer) => {
      const read = await messagesWith(jana, viewer());
      expect(read.status).toBe(404);
      expect(read.body.code).toBe('NOT_FOUND');
      expect(JSON.stringify(read.body)).not.toContain(TEXT);
      expect((await writeTo(jana, viewer())).status).toBe(404);
      expect((await overview(viewer())).body.items).toEqual([]);
    },
  );

  it('nobody writes to themselves', async () => {
    expect((await writeTo(jana, jana)).status).toBe(404);
  });

  it('once the friendship ends the conversation disappears for both, and comes back with a new one', async () => {
    await unfriend(jana, libor);
    try {
      expect((await overview(jana)).body.items).toEqual([]);
      expect((await overview(libor)).body.items).toEqual([]);
      expect((await unread(libor)).body).toEqual({ count: 0 });
      expect((await messagesWith(libor, jana)).status).toBe(404);
      expect((await writeTo(libor, jana)).status).toBe(404);
    } finally {
      await befriend(jana, libor);
    }
    const back = await messagesWith(jana, libor);
    expect(back.status).toBe(200);
    expect(back.body.items.map((m: { body: string }) => m.body)).toContain(
      TEXT,
    );
  });

  it('a block hides the conversation both ways, even before the friendship is cleaned up', async () => {
    const block = await t.prisma.userBlock.create({
      data: { blockerId: jana.id, blockedId: libor.id, source: 'USER' },
    });
    try {
      for (const [viewer, other] of [
        [jana, libor],
        [libor, jana],
      ] as const) {
        expect((await overview(viewer)).body.items).toEqual([]);
        expect((await unread(viewer)).body).toEqual({ count: 0 });
        expect((await messagesWith(other, viewer)).status).toBe(404);
        expect((await writeTo(other, viewer)).status).toBe(404);
      }
    } finally {
      await t.prisma.userBlock.delete({ where: { id: block.id } });
    }
  });

  it('a blocked or deleted account takes the conversation away', async () => {
    await t.prisma.user.update({
      where: { id: libor.id },
      data: { status: 'BLOCKED' },
    });
    try {
      expect((await overview(jana)).body.items).toEqual([]);
      expect((await messagesWith(libor, jana)).status).toBe(404);
    } finally {
      await t.prisma.user.update({
        where: { id: libor.id },
        data: { status: 'ACTIVE' },
      });
    }
  });

  it('the friend hears of a new message over the event stream, nobody else does', async () => {
    const server = t.app.getHttpServer() as import('node:http').Server;
    if (!server.listening) await new Promise<void>((r) => server.listen(0, r));
    const { port } = server.address() as import('node:net').AddressInfo;
    const listen = (viewer: TestUser, signal: AbortSignal): Promise<string> =>
      fetch(`http://127.0.0.1:${port}/api/conversations/events`, {
        headers: { cookie: viewer.cookie },
        signal,
      }).then(async (response) => {
        expect(response.headers.get('content-type')).toContain(
          'text/event-stream',
        );
        const reader = response.body!.getReader();
        let text = '';
        const decoder = new TextDecoder();
        while (!text.includes('\n\n')) {
          const { value, done } = await reader.read();
          if (done) break;
          text += decoder.decode(value);
        }
        return text;
      });

    const abort = new AbortController();
    const heardByJana = listen(jana, abort.signal);
    const heardByStranger = listen(stranger, abort.signal).catch(() => '');
    // Let both streams open before the message goes.
    await new Promise((r) => setTimeout(r, 300));
    expect((await writeTo(jana, libor, 'Přes proud')).status).toBe(201);

    const event = await heardByJana;
    expect(event).toContain('event: message');
    expect(event).toContain('Přes proud');
    expect(event).toContain(libor.id);
    await new Promise((r) => setTimeout(r, 300));
    abort.abort();
    expect(await heardByStranger).not.toContain('Přes proud');
  });

  it('a stop of the backend ends an open event stream', async () => {
    // An application of its own: this one is stopped.
    const own = await createHttpTestApp();
    const listener = await own.aSignedInUser('stop');
    const server = own.app.getHttpServer() as import('node:http').Server;
    await new Promise<void>((r) => server.listen(0, r));
    const { port } = server.address() as import('node:net').AddressInfo;
    const response = await fetch(
      `http://127.0.0.1:${port}/api/conversations/events`,
      { headers: { cookie: listener.cookie } },
    );
    expect(response.status).toBe(200);
    const reader = response.body!.getReader();
    await t.prisma.user.delete({ where: { id: listener.id } });

    const closing = own.app.close();
    const readToEnd = async (): Promise<boolean> => {
      for (;;) if ((await reader.read()).done) return true;
    };
    // The ping alone would keep the stream open, and the stop waiting, for as
    // long as the browser listens.
    const hasEnded = await Promise.race([
      readToEnd(),
      new Promise<boolean>((r) => setTimeout(() => r(false), 1000)),
    ]);
    // Let a failing test stop the application anyway.
    if (!hasEnded) await reader.cancel();
    await closing;

    expect(hasEnded).toBe(true);
  }, 20_000);
});
