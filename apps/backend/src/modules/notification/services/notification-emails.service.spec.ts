import { OutgoingEmail } from '@/core/email/outbox/email-delivery';
import { EmailOutbox } from '@/core/email/outbox/email-outbox.interface';
import { NotificationForEmail } from '@/modules/notification/domain/notification-email';
import { NotificationRepository } from '@/modules/notification/repositories/notification.repository';
import { Config } from '@/shared/config/config.service';
import { readUnsubscribeToken } from '@/shared/unsubscribe/unsubscribe-link';
import { mock, MockProxy } from 'jest-mock-extended';
import { NotificationEmailsService } from './notification-emails.service';

// react-email renders through a dynamic import Jest cannot run; the props the
// template gets stand in for the HTML.
const mockRender = jest.fn(
  (_component: unknown, props: object): Promise<string> =>
    Promise.resolve(JSON.stringify(props)),
);
jest.mock('@/core/email/render', () => ({
  renderEmail: (component: unknown, props: object): Promise<string> =>
    mockRender(component, props),
}));

const aNotification = (
  overrides: Partial<NotificationForEmail> = {},
): NotificationForEmail => ({
  id: 'n1',
  type: 'REQUEST_DECIDED',
  payload: { decision: 'REJECTED', message: 'Je plno.' },
  createdAt: new Date('2030-01-01T12:00:00Z'),
  readAt: null,
  recipientId: 'u1',
  actor: { id: 'u2', name: 'Honza' },
  event: { id: 'e1', title: 'Čtvrteční florbal' },
  group: null,
  friendRequest: null,
  recipient: {
    email: 'jana@example.com',
    emailVerified: true,
    disabledNotifications: [],
  },
  ...overrides,
});

describe('NotificationEmailsService', () => {
  beforeEach(() => mockRender.mockClear());

  const setup = (
    notifications: NotificationForEmail[],
  ): {
    repository: MockProxy<NotificationRepository>;
    outbox: MockProxy<EmailOutbox>;
    service: NotificationEmailsService;
    queued: () => OutgoingEmail[];
  } => {
    const repository = mock<NotificationRepository>();
    repository.findForEmail.mockResolvedValue(notifications);
    const outbox = mock<EmailOutbox>();
    outbox.enqueue.mockResolvedValue();
    const config = {
      frontendUrl: 'https://hobbyhub.test',
      betterAuthSecret: 'secret',
    } as Config;
    return {
      repository,
      outbox,
      service: new NotificationEmailsService(repository, outbox, config),
      queued: () => [...(outbox.enqueue.mock.calls[0]?.[0] ?? [])],
    };
  };

  it('queues one e-mail per notification, to its recipient', async () => {
    const { service, queued } = setup([aNotification()]);

    await service.queueFor(['n1']);

    expect(queued()).toEqual([
      expect.objectContaining({
        kind: 'NOTIFICATION',
        critical: false,
        recipientId: 'u1',
        to: 'jana@example.com',
        subject: 'Tvoje žádost o účast na akci byla zamítnuta',
        notificationId: 'n1',
      }),
    ]);
    expect(queued()[0].skipReason).toBeUndefined();
  });

  it('renders the text with links to the app and the overview', async () => {
    const { service, queued } = setup([aNotification()]);

    await service.queueFor(['n1']);

    expect(JSON.parse(queued()[0].html)).toEqual({
      heading: 'Tvoje žádost o účast na akci byla zamítnuta',
      body: 'Podrobnosti najdeš v detailu akce.',
      buttonLabel: 'Zobrazit akci',
      url: 'https://hobbyhub.test/events/e1',
      notificationsUrl: 'https://hobbyhub.test/notifications',
      emailSettingsUrl: 'https://hobbyhub.test/profile/settings/emails',
    });
  });

  it('gives an invitation the moment it expires', async () => {
    const { service, queued } = setup([
      aNotification({
        type: 'EVENT_PROMOTED',
        payload: {
          startsAt: '2030-01-10T17:00:00.000Z',
          promotion: { activity: 'Florbal', city: 'Praha' },
        },
      }),
    ]);

    await service.queueFor(['n1']);

    expect(queued()[0].validUntil).toEqual(
      new Date('2030-01-10T17:00:00.000Z'),
    );
  });

  it('records, but never sends, an e-mail to an unverified address', async () => {
    const { service, queued } = setup([
      aNotification({
        recipient: {
          email: 'jana@example.com',
          emailVerified: false,
          disabledNotifications: [],
        },
      }),
    ]);

    await service.queueFor(['n1']);

    expect(queued()[0]).toEqual(
      expect.objectContaining({ skipReason: 'UNVERIFIED', html: '' }),
    );
    expect(mockRender).not.toHaveBeenCalled();
  });

  it('renders an e-mail many participants get only once', async () => {
    const cancelled = { type: 'EVENT_CANCELLED' as const, payload: {} };
    const { service, queued } = setup([
      aNotification({ ...cancelled, id: 'n1', recipientId: 'u1' }),
      aNotification({ ...cancelled, id: 'n2', recipientId: 'u3' }),
    ]);

    await service.queueFor(['n1', 'n2']);

    expect(queued()).toHaveLength(2);
    expect(queued()[0].html).toBe(queued()[1].html);
    expect(mockRender).toHaveBeenCalledTimes(1);
  });

  // ADR-0061.
  it('gives everyone their own link to unsubscribe, rendering the e-mail once', async () => {
    const promoted = {
      type: 'EVENT_PROMOTED' as const,
      payload: {
        startsAt: '2030-01-10T17:00:00.000Z',
        promotion: { activity: 'Florbal', city: 'Praha' },
      },
    };
    const { service, queued } = setup([
      aNotification({ ...promoted, id: 'n1', recipientId: 'u1' }),
      aNotification({ ...promoted, id: 'n2', recipientId: 'u3' }),
    ]);

    await service.queueFor(['n1', 'n2']);

    const links = queued().map(({ html }) => {
      const props = JSON.parse(html) as { unsubscribeUrl: string };
      return new URL(props.unsubscribeUrl);
    });
    expect(links.map((url) => url.searchParams.get('topic'))).toEqual([
      'PROMOTIONS',
      'PROMOTIONS',
    ]);
    expect(
      links.map((url) =>
        readUnsubscribeToken(url.searchParams.get('token') ?? '', {
          betterAuthSecret: 'secret',
        }),
      ),
    ).toEqual([
      { userId: 'u1', topic: 'PROMOTIONS' },
      { userId: 'u3', topic: 'PROMOTIONS' },
    ]);
    expect(mockRender).toHaveBeenCalledTimes(1);
  });

  // The organizer writes the title, and it is in the heading everyone gets.
  it('never puts the token where the title of the event is', async () => {
    const title = 'example.com/__UNSUBSCRIBE_TOKEN__';
    const promoted = aNotification({
      type: 'EVENT_PROMOTED',
      event: { id: 'e1', title },
      payload: {
        startsAt: '2030-01-10T17:00:00.000Z',
        promotion: { activity: 'Florbal', city: 'Praha' },
      },
    });
    const { service, queued, outbox } = setup([promoted]);

    await service.queueFor(['n1']);
    await service.queueFor(['n1']);

    const { heading, unsubscribeUrl } = JSON.parse(queued()[0].html) as {
      heading: string;
      unsubscribeUrl: string;
    };
    const token = new URL(unsubscribeUrl).searchParams.get('token') ?? '';
    expect(heading).toContain(title);
    expect(queued()[0].html.split(token)).toHaveLength(2);
    // What stands for the token cannot be learned from an earlier e-mail.
    const placeholders = mockRender.mock.calls.map(([, props]) =>
      new URL(
        (props as { unsubscribeUrl: string }).unsubscribeUrl,
      ).searchParams.get('token'),
    );
    expect(outbox.enqueue).toHaveBeenCalledTimes(2);
    expect(new Set(placeholders).size).toBe(2);
  });

  it('offers no such link in an e-mail that always comes', async () => {
    const { service, queued } = setup([
      aNotification({ type: 'EVENT_CANCELLED', payload: {} }),
    ]);

    await service.queueFor(['n1']);

    expect(JSON.parse(queued()[0].html)).not.toHaveProperty('unsubscribeUrl');
  });

  it('leaves out a notification that has no e-mail', async () => {
    const { service, queued } = setup([
      aNotification({ id: 'n1', type: 'CONFIRMATION_PROMPT' }),
      aNotification({ id: 'n2', type: 'EVENT_CANCELLED', payload: {} }),
    ]);

    await service.queueFor(['n1', 'n2']);

    expect(queued().map((email) => email.notificationId)).toEqual(['n2']);
    expect(queued()[0].critical).toBe(true);
  });

  // The bell keeps it; only the e-mail stays home.
  it('leaves out a type the recipient switched off for e-mail', async () => {
    const { service, queued } = setup([
      aNotification({
        id: 'n1',
        type: 'SPOT_AVAILABLE',
        payload: {},
        recipient: {
          email: 'jana@example.com',
          emailVerified: true,
          disabledNotifications: ['SPOT_AVAILABLE'],
        },
      }),
      aNotification({
        id: 'n2',
        type: 'SPOT_AVAILABLE',
        payload: {},
        recipientId: 'u3',
        recipient: {
          email: 'petr@example.com',
          emailVerified: true,
          disabledNotifications: ['MONTHLY_RECOMMENDATION'],
        },
      }),
    ]);

    await service.queueFor(['n1', 'n2']);

    expect(queued().map((email) => email.notificationId)).toEqual(['n2']);
    expect(queued()[0].critical).toBe(true);
  });
});
