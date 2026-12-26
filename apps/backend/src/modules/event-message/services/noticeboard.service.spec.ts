import { BoardMessageRecord } from '@/modules/event-message/domain/noticeboard';
import { NoticeboardRepository } from '@/modules/event-message/repositories/noticeboard.repository';
import { EventSeatFacts } from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import { Identity } from '@/shared/auth/domain/identity';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import {
  BadRequestException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { mock } from 'jest-mock-extended';
import { NoticeboardService } from './noticeboard.service';

const now = new Date('2030-01-10T12:00:00Z');
const organizer = { id: 'organizer' } as Identity;
const participant = { id: 'p1' } as Identity;

const record: BoardMessageRecord = {
  id: 'm1',
  createdAt: now,
  editedAt: null,
  body: 'Sraz u šaten.',
  isForEveryone: true,
  mainOrganizerId: 'organizer',
  sender: { id: 'organizer', name: 'Tomáš', image: null },
  reactions: [],
  pollOptions: [{ id: 'a', label: 'Ano' }],
  pollVotes: [],
};

describe('NoticeboardService', () => {
  const setup = (event: Partial<EventSeatFacts> | null = {}) => {
    const repository = mock<NoticeboardRepository>();
    repository.findOne.mockResolvedValue(record);
    repository.findPage.mockResolvedValue({ items: [record], total: 1 });
    const events = mock<EventsService>();
    events.getVisibleEventSeatFacts.mockImplementation((_id, userId) =>
      Promise.resolve(
        event &&
          ({
            status: 'PUBLISHED',
            isHidden: false,
            endAt: new Date('2030-01-11T12:00:00Z'),
            organizerIds: ['organizer'],
            hasSeat: userId === 'p1',
            ...event,
          } as EventSeatFacts),
      ),
    );
    const blocks = mock<UserBlockVisibility>();
    blocks.mutedFor.mockResolvedValue([]);
    return {
      repository,
      service: new NoticeboardService(repository, events, blocks),
    };
  };
  const page = { offset: 0, limit: 3 };

  it('reads with the eyes of a participant', async () => {
    const { repository, service } = setup();

    await expect(
      service.getPage(participant, 'e1', page, now),
    ).resolves.toMatchObject({ total: 1, isOrganizer: false, isOpen: true });
    expect(repository.findPage).toHaveBeenCalledWith(
      'e1',
      { userId: 'p1', isOrganizer: false, mutedIds: [] },
      page,
    );
  });

  it.each([
    ['someone without a seat', { hasSeat: false }],
    ['anyone on an event they may not see', null],
  ])('answers 404 to %s', async (_who, event) => {
    const { repository, service } = setup(event);
    const user = { id: event && 'hasSeat' in event ? 'x' : 'p1' } as Identity;

    await expect(service.getPage(user, 'e1', page, now)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(repository.findPage).not.toHaveBeenCalled();
  });

  it('lets the author change the words and nobody else', async () => {
    const { repository, service } = setup();
    repository.findOne.mockResolvedValue({ ...record, pollOptions: [] });

    await service.edit(organizer, 'e1', 'm1', 'Nové znění', now);
    await expect(
      service.edit(participant, 'e1', 'm1', 'Cizí znění', now),
    ).rejects.toBeInstanceOf(HttpException);

    expect(repository.edit).toHaveBeenCalledTimes(1);
  });

  it('refuses to change a message with a poll', async () => {
    const { repository, service } = setup();

    await expect(
      service.edit(organizer, 'e1', 'm1', 'Jiná otázka', now),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.edit).not.toHaveBeenCalled();
  });

  it('keeps deleting to the organizers', async () => {
    const { repository, service } = setup();

    await expect(
      service.delete(participant, 'e1', 'm1', now),
    ).rejects.toBeInstanceOf(HttpException);
    await service.delete(organizer, 'e1', 'm1', now);

    expect(repository.softDelete).toHaveBeenCalledTimes(1);
  });

  it('takes no reaction nor vote once the event is over', async () => {
    const { repository, service } = setup({ endAt: now });

    await expect(
      service.react(participant, 'e1', 'm1', { emoji: '👍', isOn: true }, now),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.vote(participant, 'e1', 'm1', 'a', now),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.setReaction).not.toHaveBeenCalled();
    expect(repository.vote).not.toHaveBeenCalled();
  });

  it('votes only for an answer of that poll, in a message it can read', async () => {
    const { repository, service } = setup();

    await expect(
      service.vote(participant, 'e1', 'm1', 'other', now),
    ).rejects.toBeInstanceOf(NotFoundException);
    repository.findOne.mockResolvedValue(null);
    await expect(
      service.vote(participant, 'e1', 'm1', 'a', now),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.vote).not.toHaveBeenCalled();
  });
});
