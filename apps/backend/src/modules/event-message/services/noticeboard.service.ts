import {
  boardMessageOf,
  BoardMessageRecord,
  BoardPage,
  BoardReaction,
  isBoardOpen,
} from '@/modules/event-message/domain/noticeboard';
import {
  BoardReader,
  NoticeboardRepository,
} from '@/modules/event-message/repositories/noticeboard.repository';
import { EventSeatFacts, isOrganizerOf } from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import { Identity } from '@/shared/auth/domain/identity';
import { apiError } from '@/shared/http/api-error';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';

type Access = { event: EventSeatFacts; reader: BoardReader };

// ADR-0052: the organizers and the people with a seat read the board; to
// everyone else it does not exist (404).
@Injectable()
export class NoticeboardService {
  constructor(
    private readonly repository: NoticeboardRepository,
    private readonly events: EventsService,
    private readonly blocks: UserBlockVisibility,
  ) {}

  async getPage(
    user: Identity,
    eventId: string,
    page: { offset: number; limit: number },
    now: Date = new Date(),
  ): Promise<BoardPage> {
    const { event, reader } = await this.access(user, eventId, now);
    const { items, total } = await this.repository.findPage(
      eventId,
      reader,
      page,
    );
    return {
      items: items.map((item) => boardMessageOf(item, reader)),
      total,
      isOrganizer: reader.isOrganizer,
      isOpen: isBoardOpen(event, now),
    };
  }

  async edit(
    user: Identity,
    eventId: string,
    messageId: string,
    body: string,
    now: Date = new Date(),
  ): Promise<void> {
    const { reader } = await this.access(user, eventId, now);
    const message = await this.message(eventId, messageId, reader);
    if (message.pollOptions.length > 0) {
      throw apiError(HttpStatus.BAD_REQUEST, ['POLL_NOT_EDITABLE'], {
        message: 'A message with a poll cannot be changed',
      });
    }
    if (!boardMessageOf(message, reader).canEdit) {
      throw apiError(HttpStatus.FORBIDDEN, ['NOT_AUTHOR'], {
        message: 'Only the organizer who wrote the message can change it',
      });
    }
    // Saving the same words does not mark the message as edited.
    if (body === message.body) return;
    await this.repository.edit(messageId, body, now);
  }

  async delete(
    user: Identity,
    eventId: string,
    messageId: string,
    now: Date = new Date(),
  ): Promise<void> {
    const { reader } = await this.access(user, eventId, now);
    if (!reader.isOrganizer) {
      throw apiError(HttpStatus.FORBIDDEN, ['NOT_ORGANIZER'], {
        message: 'Only an organizer can delete a message',
      });
    }
    await this.message(eventId, messageId, reader);
    await this.repository.softDelete(messageId, now);
  }

  async react(
    user: Identity,
    eventId: string,
    messageId: string,
    reaction: { emoji: BoardReaction; isOn: boolean },
    now: Date = new Date(),
  ): Promise<void> {
    const { event, reader } = await this.access(user, eventId, now);
    this.assertOpen(event, now);
    await this.message(eventId, messageId, reader);
    await this.repository.setReaction(
      messageId,
      user.id,
      reaction.emoji,
      reaction.isOn,
    );
  }

  async vote(
    user: Identity,
    eventId: string,
    messageId: string,
    optionId: string,
    now: Date = new Date(),
  ): Promise<void> {
    const { event, reader } = await this.access(user, eventId, now);
    this.assertOpen(event, now);
    const message = await this.message(eventId, messageId, reader);
    if (!message.pollOptions.some((option) => option.id === optionId)) {
      throw new NotFoundException('No such answer in the poll');
    }
    await this.repository.vote(messageId, user.id, optionId);
  }

  private async access(
    user: Identity,
    eventId: string,
    now: Date,
  ): Promise<Access> {
    const event = await this.events.getVisibleEventSeatFacts(
      eventId,
      user.id,
      undefined,
      now,
    );
    const isOrganizer = event ? isOrganizerOf(event, user.id) : false;
    // An event an administrator hid is not among the visible ones: it has no
    // board until it is back.
    if (!event || (!isOrganizer && !event.hasSeat)) {
      throw new NotFoundException('Event not found');
    }
    const mutedIds = await this.blocks.mutedFor(user.id);
    return { event, reader: { userId: user.id, isOrganizer, mutedIds } };
  }

  private async message(
    eventId: string,
    messageId: string,
    reader: BoardReader,
  ): Promise<BoardMessageRecord> {
    const message = await this.repository.findOne(eventId, messageId, reader);
    if (!message) throw new NotFoundException('Message not found');
    return message;
  }

  private assertOpen(event: EventSeatFacts, now: Date): void {
    if (!isBoardOpen(event, now)) {
      throw apiError(HttpStatus.BAD_REQUEST, ['BOARD_CLOSED'], {
        message: 'The event is over or cancelled',
      });
    }
  }
}
