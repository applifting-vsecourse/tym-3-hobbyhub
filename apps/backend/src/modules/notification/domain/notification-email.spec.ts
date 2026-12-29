import { Notification, NotificationType } from './notification';
import { notificationEmailOf } from './notification-email';

const APPLICANT = 'Honza Novák';
const EVENT_TITLE = 'Čtvrteční florbal';
const GROUP_NAME = 'Běžci z Letné';
const MESSAGE = 'Je plno.';

const aNotification = (
  overrides: Partial<Notification> = {},
): Notification => ({
  id: 'n1',
  type: 'NEW_REQUESTS',
  payload: {},
  createdAt: new Date('2030-01-01T12:00:00Z'),
  readAt: null,
  recipientId: 'u1',
  actor: { id: 'u2', name: APPLICANT },
  event: { id: 'e1', title: EVENT_TITLE },
  group: null,
  friendRequest: null,
  ...overrides,
});

const aboutGroup = {
  event: null,
  group: { id: 'g1', name: GROUP_NAME },
};

describe('notificationEmailOf', () => {
  // ADR-0034: the one e-mail that names the event, and says it is paid.
  describe('a paid invitation', () => {
    const promoted = (city: string | null): Notification =>
      aNotification({
        type: 'EVENT_PROMOTED',
        event: { id: 'e1', title: 'Čtvrteční\nflorbal' },
        payload: {
          startsAt: '2030-01-10T17:00:00.000Z',
          promotion: { activity: 'Florbal', city },
        },
      });

    it('names the event, its activity, time and city, and expires with the start', () => {
      const email = notificationEmailOf(promoted('Praha'));

      expect(email).toMatchObject({
        subject: 'Propagovaná akce: Čtvrteční florbal',
        path: '/events/e1',
        critical: false,
        validUntil: new Date('2030-01-10T17:00:00.000Z'),
      });
      expect(email?.body).toContain('Florbal · čtvrtek 10. ledna');
      expect(email?.body).toContain('18:00 · Praha.');
      expect(email?.body).toContain('Organizátor za propagaci platí.');
    });

    it('says online instead of a city', () => {
      expect(notificationEmailOf(promoted(null))?.body).toContain('· online.');
    });

    it('never names the organizer', () => {
      expect(
        JSON.stringify(notificationEmailOf(promoted('Praha'))),
      ).not.toContain(APPLICANT);
    });
  });

  it('tells an organizer there is a request and leads to the requests', () => {
    expect(notificationEmailOf(aNotification())).toEqual(
      expect.objectContaining({
        subject: 'Máš novou žádost o účast na své akci',
        buttonLabel: 'Zobrazit žádosti',
        path: '/events/e1/participants?tab=requests',
        critical: false,
      }),
    );
  });

  it('tells a rejected applicant and leads to the event', () => {
    expect(
      notificationEmailOf(
        aNotification({
          type: 'REQUEST_DECIDED',
          payload: { decision: 'REJECTED', message: MESSAGE },
        }),
      ),
    ).toEqual(
      expect.objectContaining({
        subject: 'Tvoje žádost o účast na akci byla zamítnuta',
        path: '/events/e1',
      }),
    );
  });

  it('tells an approved applicant', () => {
    const email = notificationEmailOf(
      aNotification({
        type: 'REQUEST_DECIDED',
        payload: { decision: 'APPROVED' },
      }),
    );

    expect(email?.subject).toBe('Tvoje žádost o účast na akci byla schválena');
    expect(email?.critical).toBe(false);
  });

  it.each([
    [['TIME'], 'Akce, na kterou jdeš, má nový čas'],
    [['PLACE'], 'Akce, na kterou jdeš, má nové místo'],
    [['TIME', 'PLACE'], 'Akce, na kterou jdeš, má nový čas i místo'],
  ] as const)('a change of %j is critical', (changes, subject) => {
    const email = notificationEmailOf(
      aNotification({
        type: 'EVENT_CHANGED',
        payload: { changes: [...changes] },
      }),
    );

    expect(email).toEqual(
      expect.objectContaining({ subject, path: '/events/e1', critical: true }),
    );
  });

  it('a cancellation is critical', () => {
    expect(
      notificationEmailOf(aNotification({ type: 'EVENT_CANCELLED' })),
    ).toEqual(
      expect.objectContaining({
        subject: 'Akce, na kterou jdeš, byla zrušena',
        critical: true,
      }),
    );
  });

  it('tells an organizer a participant cancelled and leads to the event', () => {
    expect(
      notificationEmailOf(
        aNotification({
          type: 'PARTICIPANT_CANCELLED',
          payload: { message: MESSAGE },
        }),
      ),
    ).toEqual({
      subject: 'Účastník se odhlásil z tvé akce',
      heading: 'Účastník se odhlásil z tvé akce',
      body: 'Uvolnilo se místo. Kdo to byl a proč, najdeš v přehledu účastníků akce.',
      buttonLabel: 'Zobrazit akci',
      path: '/events/e1',
      critical: false,
    });
  });

  // Every e-mail to an applicant or a participant leads to the
  // event as it is now; only a change and a cancellation are critical, so
  // nobody comes for nothing.
  it.each<[NotificationType, Notification['payload'], boolean]>([
    ['REQUEST_DECIDED', { decision: 'APPROVED' }, false],
    ['REQUEST_DECIDED', { decision: 'REJECTED', message: MESSAGE }, false],
    ['EVENT_CHANGED', { changes: ['TIME'] }, true],
    ['EVENT_CHANGED', { changes: ['PLACE'] }, true],
    ['EVENT_CHANGED', { changes: ['TIME', 'PLACE'] }, true],
    ['EVENT_CANCELLED', {}, true],
  ])(
    '%s %j leads to the event detail, critical: %s',
    (type, payload, critical) => {
      expect(notificationEmailOf(aNotification({ type, payload }))).toEqual(
        expect.objectContaining({
          buttonLabel: 'Zobrazit akci',
          path: '/events/e1',
          critical,
        }),
      );
    },
  );

  // ADR-0021: a reminder says only that the event is near, not what,
  // where or when: a late one may go after an outage, so neither "zítra" nor
  // "za 2 hodiny" would hold. Both versions are critical; late is worthless.
  it.each<Notification['payload']>([
    { reminder: 'DAY', startsAt: '2030-01-02T17:00:00.000Z' },
    { reminder: 'TWO_HOURS', startsAt: '2030-01-02T17:00:00.000Z' },
  ])('reminds a participant %j that the event is near', (payload) => {
    const content = notificationEmailOf(
      aNotification({ type: 'EVENT_REMINDER', payload }),
    );

    expect(JSON.stringify(content)).not.toMatch(/zítra|hodin/);
    expect(content).toEqual(
      expect.objectContaining({
        subject: 'Akce, na kterou jdeš, se blíží',
        buttonLabel: 'Zobrazit akci',
        path: '/events/e1',
        critical: true,
      }),
    );
  });

  it('reminds an organizer and leads to the participants, without the numbers', () => {
    const content = notificationEmailOf(
      aNotification({
        type: 'HOSTED_EVENT_REMINDER',
        payload: {
          reminder: 'TWO_HOURS',
          startsAt: '2030-01-02T17:00:00.000Z',
          occupancy: {
            occupiedSpots: 7,
            maxParticipants: 12,
            missingToMinimum: 1,
          },
        },
      }),
    );

    expect(content).toEqual(
      expect.objectContaining({
        subject: 'Tvoje akce se blíží',
        buttonLabel: 'Zobrazit účastníky',
        path: '/events/e1/participants?tab=participants',
        critical: true,
      }),
    );
    expect(JSON.stringify(content)).not.toMatch(/\b(7|12)\b/);
  });

  it('tells a group’s admins and leads to the group’s requests', () => {
    expect(notificationEmailOf(aNotification(aboutGroup))).toEqual(
      expect.objectContaining({
        subject: 'Máš novou žádost o členství ve své skupině',
        path: '/groups/g1/members?tab=requests',
      }),
    );
  });

  it('tells an applicant the group’s decision', () => {
    expect(
      notificationEmailOf(
        aNotification({
          ...aboutGroup,
          type: 'REQUEST_DECIDED',
          payload: { decision: 'REJECTED', message: MESSAGE },
        }),
      ),
    ).toEqual(
      expect.objectContaining({
        subject: 'Tvoje žádost o členství ve skupině byla zamítnuta',
        path: '/groups/g1',
      }),
    );
  });

  // The visibility matrix: an e-mail carries only the reason and a link,
  // never a name, a title or someone's message.
  describe.each<[string, Partial<Notification>]>([
    ['an event', {}],
    ['a group', aboutGroup],
  ])('about %s, it names nobody and nothing', (_about, target) => {
    it.each<[NotificationType, Notification['payload']]>([
      ['NEW_REQUESTS', {}],
      ['REQUEST_DECIDED', { decision: 'REJECTED', message: MESSAGE }],
      ['REQUEST_DECIDED', { decision: 'APPROVED', message: MESSAGE }],
      ['EVENT_CHANGED', { changes: ['TIME', 'PLACE'] }],
      ['EVENT_CANCELLED', {}],
      ['PARTICIPANT_CANCELLED', { message: MESSAGE }],
      ['SPOT_AVAILABLE', {}],
      [
        'EVENT_REMINDER',
        { reminder: 'DAY', startsAt: '2030-01-02T17:00:00.000Z' },
      ],
      [
        'HOSTED_EVENT_REMINDER',
        { reminder: 'DAY', startsAt: '2030-01-02T17:00:00.000Z' },
      ],
      [
        'RATING_PROMPT',
        { prompt: 'FIRST', deadline: '2030-01-09T19:00:00.000Z' },
      ],
      [
        'HOSTED_RATING_PROMPT',
        { prompt: 'LAST_CALL', deadline: '2030-01-09T19:00:00.000Z' },
      ],
      ['EVENT_MESSAGE', { message: MESSAGE }],
    ])('%s %j', (type, payload) => {
      const text = JSON.stringify(
        notificationEmailOf(aNotification({ ...target, type, payload })),
      );

      for (const secret of [APPLICANT, EVENT_TITLE, GROUP_NAME, MESSAGE]) {
        expect(text).not.toContain(secret);
      }
    });
  });

  // ADR-0040: the organizer's message stays in the app, and so do the
  // event and the organizer's name; the bell has it whole.
  describe('a message from the organizer', () => {
    const message = aNotification({
      type: 'EVENT_MESSAGE',
      actor: { id: 'u2', name: 'Pořadatel Petr' },
      payload: { message: 'Vezměte si sálovky, sraz u zadního vchodu.' },
    });

    it('says there is a message and leads to the notifications', () => {
      expect(notificationEmailOf(message)).toEqual({
        subject: 'Máš novou zprávu od organizátora akce',
        heading: 'Máš novou zprávu od organizátora akce',
        body: 'Organizátor akce, na kterou jdeš, poslal zprávu účastníkům. Co píše, uvidíš v upozorněních v aplikaci.',
        buttonLabel: 'Zobrazit zprávu',
        path: '/notifications',
        critical: false,
      });
    });

    it('carries neither the words, nor the event, nor who wrote them', () => {
      const text = JSON.stringify(notificationEmailOf(message));

      for (const secret of ['sálovky', 'Pořadatel Petr', EVENT_TITLE, 'e1']) {
        expect(text).not.toContain(secret);
      }
    });
  });

  // ADR-0027: the calls to rate lead to the rating page and say no
  // date: the e-mail may be read after the deadline moved closer.
  describe('a call to rate an event', () => {
    it.each<[NotificationType, 'FIRST' | 'LAST_CALL', string]>([
      ['RATING_PROMPT', 'FIRST', 'Jak se ti akce líbila? Ohodnoť organizátora'],
      ['RATING_PROMPT', 'LAST_CALL', 'Poslední den na ohodnocení organizátora'],
      [
        'HOSTED_RATING_PROMPT',
        'FIRST',
        'Jací byli spoluhráči? Ohodnoť účastníky své akce',
      ],
      [
        'HOSTED_RATING_PROMPT',
        'LAST_CALL',
        'Poslední den na ohodnocení účastníků tvé akce',
      ],
    ])('%s %s leads to the rating page', (type, prompt, subject) => {
      expect(
        notificationEmailOf(
          aNotification({
            type,
            actor: null,
            payload: { prompt, deadline: '2030-01-09T19:00:00.000Z' },
          }),
        ),
      ).toEqual(
        expect.objectContaining({
          subject,
          path: '/events/e1/ratings',
          critical: false,
        }),
      );
    });
  });

  describe('an event an administrator hid', () => {
    it('tells an organizer, without the reason, and leads to the event', () => {
      const email = notificationEmailOf(
        aNotification({
          type: 'EVENT_HIDDEN',
          actor: null,
          payload: { reason: 'Nabízí placené služby.' },
        }),
      );

      expect(email).toEqual(
        expect.objectContaining({
          subject: 'Tvoji akci skryl správce',
          path: '/events/e1',
          critical: true,
        }),
      );
      expect(JSON.stringify(email)).not.toContain('Nabízí placené služby.');
    });

    it('tells a participant it is gone and leads to their own events', () => {
      const email = notificationEmailOf(
        aNotification({ type: 'EVENT_HIDDEN', actor: null }),
      );

      expect(email).toEqual(
        expect.objectContaining({
          subject: 'Akce, kterou máš v přehledu, byla odstraněna',
          path: '/my-events',
        }),
      );
      expect(JSON.stringify(email)).not.toContain(EVENT_TITLE);
    });

    it('tells everyone when it is back', () => {
      expect(
        notificationEmailOf(
          aNotification({ type: 'EVENT_RESTORED', actor: null }),
        ),
      ).toEqual(
        expect.objectContaining({
          subject: 'Akce, kterou máš v přehledu, je zpět',
          path: '/events/e1',
          critical: false,
        }),
      );
    });
  });

  // ADR-0023: only that the report was dealt with, never about what or
  // how: it must not give away a block between two people.
  it('tells a reporter their report was dealt with, and nothing more', () => {
    const content = notificationEmailOf(
      aNotification({
        type: 'REPORT_RESOLVED',
        actor: null,
        event: null,
        group: null,
      }),
    );

    expect(content).toEqual({
      subject: 'Tvoje nahlášení jsme vyřídili',
      heading: 'Tvoje nahlášení jsme vyřídili',
      body: 'Děkujeme, že pomáháš udržet HobbyHub bezpečný. Správce tvoje nahlášení prošel a vyřídil.',
      buttonLabel: 'Zobrazit upozornění',
      path: '/notifications',
      critical: false,
    });
  });

  // Neither the title nor how many seats; a free seat is first come,
  // first served, so it goes first.
  it('tells a watcher a seat freed up, critical and without the title', () => {
    const content = notificationEmailOf(
      aNotification({ type: 'SPOT_AVAILABLE', actor: null, payload: {} }),
    );

    expect(content).toEqual({
      subject: 'Na akci, kterou hlídáš, se uvolnilo místo',
      heading: 'Na akci, kterou hlídáš, se uvolnilo místo',
      body: 'Místo ti nedržíme: dostane ho, kdo se přihlásí první. Přihlásit se můžeš v detailu akce.',
      buttonLabel: 'Zobrazit akci',
      path: '/events/e1',
      critical: true,
    });
    expect(JSON.stringify(content)).not.toContain(EVENT_TITLE);
  });

  it('tells someone with a head start when the others hear, in Prague time', () => {
    const content = notificationEmailOf(
      aNotification({
        type: 'SPOT_AVAILABLE',
        actor: null,
        payload: { othersToldAt: '2030-01-01T17:45:00.000Z' },
      }),
    );

    expect(content?.body).toBe(
      'Víš to jako první, ostatním dáme vědět v 18:45. Místo ti nedržíme: dostane ho, kdo se přihlásí první. Přihlásit se můžeš v detailu akce.',
    );
  });

  it('has no e-mail for a type nothing creates yet', () => {
    expect(
      notificationEmailOf(aNotification({ type: 'CONFIRMATION_PROMPT' })),
    ).toBeNull();
  });

  describe('a friend request', () => {
    const friendRequest = { id: 'fr1', status: 'PENDING' as const };

    it('tells the recipient there is a request, without the name, and leads to the tab', () => {
      const content = notificationEmailOf(
        aNotification({
          type: 'FRIEND_REQUEST',
          event: null,
          friendRequest,
        }),
      );

      expect(content).toEqual(
        expect.objectContaining({
          subject: 'Máš novou žádost o přátelství',
          buttonLabel: 'Zobrazit žádosti',
          path: '/friends?tab=requests',
          critical: false,
        }),
      );
      const text = JSON.stringify(content);
      expect(text).not.toContain(APPLICANT);
    });

    it('has no e-mail for an accepted request, only the bell', () => {
      expect(
        notificationEmailOf(
          aNotification({
            type: 'FRIEND_REQUEST_ACCEPTED',
            event: null,
            friendRequest: { id: 'fr1', status: 'ACCEPTED' },
          }),
        ),
      ).toBeNull();
    });
  });

  it('has no e-mail when the event or group is gone', () => {
    expect(
      notificationEmailOf(aNotification({ event: null, group: null })),
    ).toBeNull();
  });

  // ADR-0042: only the reason and the way to /premium; never the
  // amount, the card nor until when premium runs.
  describe("the owner's premium", () => {
    const aboutPremium = (
      type: NotificationType,
    ): ReturnType<typeof notificationEmailOf> =>
      notificationEmailOf(
        aNotification({
          type,
          actor: null,
          event: null,
          group: null,
          payload: { premiumUntil: '2030-02-15T12:00:00.000Z' },
        }),
      );

    it.each([
      ['PREMIUM_RENEWED' as const, 'Předplatné HobbyHub Premium se obnovilo'],
      [
        'PREMIUM_RENEWAL_FAILED' as const,
        'Platba za HobbyHub Premium se nepovedla',
      ],
      ['PREMIUM_ENDING' as const, 'HobbyHub Premium ti brzy skončí'],
      [
        'PREMIUM_CARD_CHANGED' as const,
        'Karta pro HobbyHub Premium se změnila',
      ],
    ])('says why %s and leads to /premium', (type, heading) => {
      const content = aboutPremium(type);

      expect(content).toMatchObject({
        subject: heading,
        heading,
        buttonLabel: 'Zobrazit Premium',
        path: '/premium',
        critical: false,
      });
      expect(content?.body).not.toMatch(/\d/);
    });

    it('sends no e-mail of a purchase: the page showed it', () => {
      expect(aboutPremium('PREMIUM_PAID')).toBeNull();
    });
  });
});
