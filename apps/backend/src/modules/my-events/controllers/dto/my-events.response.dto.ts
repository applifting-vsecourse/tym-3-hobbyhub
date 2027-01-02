import {
  APPLICATION_STATUSES,
  ApplicationStatus,
  MyEventsPage,
  MyPastEvent,
  MyReminder,
  MySavedEvent,
  MyUpcomingEvent,
  REMINDER_KINDS,
  ReminderKind,
  UPCOMING_STATUSES,
  UpcomingStatus,
} from '@/modules/my-events/domain/my-events';
import { EventListItemResponseDto } from '@/shared/dto/event-list-item.response.dto';
import { ApiProperty } from '@nestjs/swagger';

abstract class MyEventsPageResponseDto {
  @ApiProperty({
    description: 'All events of the user on this list, not just this page',
  })
  total!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Offset of the next page; null on the last one',
  })
  nextOffset!: number | null;
}

export class UpcomingEventResponseDto {
  @ApiProperty({
    enum: UPCOMING_STATUSES,
    description: 'HOST organizes the event; the rest is their own application',
  })
  status!: UpcomingStatus;

  @ApiProperty({ type: EventListItemResponseDto })
  event!: EventListItemResponseDto;

  @ApiProperty({
    description: 'Hidden by an administrator; only its host ever gets true',
  })
  isHidden!: boolean;

  @ApiProperty({
    description: 'Private; only its host ever gets true',
  })
  isPrivate!: boolean;

  @ApiProperty({
    description:
      'Only for members of its group: a link to its page opens it to nobody else. Only its host ever gets true',
  })
  isGroupOnly!: boolean;

  @ApiProperty({
    description: 'Requests waiting for the host to decide; 0 to anyone else',
  })
  pendingRequestCount!: number;

  @ApiProperty({
    description:
      'The event starts soon and people are missing to its minimum; only its host ever gets true',
  })
  needsPeople!: boolean;

  @ApiProperty({
    description:
      'The user may have the event promoted and topped, premium aside: they are its main organizer and the public list shows it',
  })
  canBoost!: boolean;

  static fromDomain(upcoming: MyUpcomingEvent): UpcomingEventResponseDto {
    const { status, event, pendingRequestCount, needsPeople, canBoost } =
      upcoming;
    return {
      status,
      event: EventListItemResponseDto.fromDomain(event),
      ...hostMarksOf(event, status === 'HOST'),
      isGroupOnly: isGroupOnlyOf(event, status === 'HOST'),
      pendingRequestCount,
      needsPeople,
      canBoost,
    };
  }
}

export class UpcomingEventsResponseDto extends MyEventsPageResponseDto {
  @ApiProperty({ type: [UpcomingEventResponseDto] })
  items!: UpcomingEventResponseDto[];

  static fromDomain(
    page: MyEventsPage<MyUpcomingEvent>,
  ): UpcomingEventsResponseDto {
    return {
      ...page,
      items: page.items.map(UpcomingEventResponseDto.fromDomain),
    };
  }
}

export class PastEventResponseDto {
  @ApiProperty({ description: 'The user organized the event' })
  isHost!: boolean;

  @ApiProperty({
    enum: APPLICATION_STATUSES,
    nullable: true,
    description: 'How the application of the user ended; null to the host',
  })
  status!: ApplicationStatus | null;

  @ApiProperty({ type: EventListItemResponseDto })
  event!: EventListItemResponseDto;

  @ApiProperty({
    description:
      'The event was called off; true also where the status is WITHDRAWN or REJECTED, which says only what became of the application',
  })
  isEventCancelled!: boolean;

  @ApiProperty({
    description: 'Hidden by an administrator; only its host ever gets true',
  })
  isHidden!: boolean;

  @ApiProperty({ description: 'Private; only its host ever gets true' })
  isPrivate!: boolean;

  @ApiProperty({
    description:
      'The signed-in person may still rate the organizer: they had a seat, the rating period is on and they have not rated yet',
  })
  canRateOrganizer!: boolean;

  @ApiProperty({
    description:
      'How many participants the signed-in main organizer may still rate; 0 otherwise',
  })
  participantsToRate!: number;

  static fromDomain({ event, ...past }: MyPastEvent): PastEventResponseDto {
    return {
      isHost: past.isHost,
      status: past.status,
      event: EventListItemResponseDto.fromDomain(event),
      isEventCancelled: past.isEventCancelled,
      ...hostMarksOf(event, past.isHost),
      canRateOrganizer: past.canRateOrganizer,
      participantsToRate: past.participantsToRate,
    };
  }
}

export class PastEventsResponseDto extends MyEventsPageResponseDto {
  @ApiProperty({ type: [PastEventResponseDto] })
  items!: PastEventResponseDto[];

  static fromDomain(page: MyEventsPage<MyPastEvent>): PastEventsResponseDto {
    return { ...page, items: page.items.map(PastEventResponseDto.fromDomain) };
  }
}

export class ReminderResponseDto {
  @ApiProperty({ enum: REMINDER_KINDS })
  kind!: ReminderKind;

  @ApiProperty({
    description:
      'The waiting requests, the people missing to the minimum, or the participants to rate; 1 otherwise',
  })
  count!: number;

  @ApiProperty({ type: EventListItemResponseDto })
  event!: EventListItemResponseDto;

  @ApiProperty({
    description:
      'The event the user organizes is private: a link to its page opens it to nobody new',
  })
  isPrivate!: boolean;

  @ApiProperty({
    description:
      'Only for members of its group: a link to its page opens it to nobody else. Only its host ever gets true',
  })
  isGroupOnly!: boolean;

  @ApiProperty({
    description:
      'The user may have the event promoted and topped, premium aside: they are its main organizer and the public list shows it',
  })
  canBoost!: boolean;

  static fromDomain({
    kind,
    count,
    event,
    canBoost,
  }: MyReminder): ReminderResponseDto {
    const isHost = kind === 'JOIN_REQUESTS' || kind === 'MISSING_PEOPLE';
    return {
      kind,
      count,
      event: EventListItemResponseDto.fromDomain(event),
      isPrivate: hostMarksOf(event, isHost).isPrivate,
      isGroupOnly: isGroupOnlyOf(event, isHost),
      canBoost,
    };
  }
}

export class RemindersResponseDto {
  @ApiProperty({ type: [ReminderResponseDto] })
  items!: ReminderResponseDto[];

  static fromDomain(reminders: MyReminder[]): RemindersResponseDto {
    return { items: reminders.map(ReminderResponseDto.fromDomain) };
  }
}

// An event on the "Uložené" list. Nothing about who else saved it.
export class SavedEventResponseDto extends EventListItemResponseDto {
  @ApiProperty({
    description:
      'The signed-in user watches the event for a free seat; only they ever see it',
  })
  watchesFreeSpot!: boolean;

  @ApiProperty({
    description:
      'The user watches the event and has a seat there to take now; false while those with premium have a head start',
  })
  hasFreedSpot!: boolean;

  @ApiProperty({
    description:
      'The user may start watching the event now: it is full, has not started, and nothing else keeps them from asking to join',
  })
  canWatchFreeSpot!: boolean;

  static fromSaved(event: MySavedEvent): SavedEventResponseDto {
    return {
      ...EventListItemResponseDto.fromDomain(event),
      watchesFreeSpot: event.watchesFreeSpot,
      hasFreedSpot: event.hasFreedSpot,
      canWatchFreeSpot: event.canWatchFreeSpot,
    };
  }
}

export class SavedEventsResponseDto extends MyEventsPageResponseDto {
  @ApiProperty({ type: [SavedEventResponseDto] })
  items!: SavedEventResponseDto[];

  static fromDomain(page: MyEventsPage<MySavedEvent>): SavedEventsResponseDto {
    return {
      ...page,
      items: page.items.map((event) => SavedEventResponseDto.fromSaved(event)),
    };
  }
}

const isGroupOnlyOf = (
  event: MyUpcomingEvent['event'],
  isHost: boolean,
): boolean => isHost && event.visibility === 'GROUP_ONLY';

// What an administrator hid, or the organizer made private, is the host's to
// know: a guest gets neither.
const hostMarksOf = (
  event: MyUpcomingEvent['event'],
  isHost: boolean,
): { isHidden: boolean; isPrivate: boolean } => ({
  isHidden: isHost && event.isHidden,
  isPrivate: isHost && event.visibility === 'PRIVATE',
});
