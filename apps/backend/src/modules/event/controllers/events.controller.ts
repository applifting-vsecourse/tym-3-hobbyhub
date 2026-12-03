import { EventPromotionsService } from '@/modules/event/services/event-promotions.service';
import { EventsService } from '@/modules/event/services/events.service';
import { FriendEventsService } from '@/modules/event/services/friend-events.service';
import { OptionalUser, User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import { OptionalUserGuard } from '@/shared/auth/guards/optional-user.guard';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CancelEventDto } from './dto/cancel-event.dto';
import { CreateEventDto } from './dto/create-event.dto';
import { eventFilterOf } from './dto/event-filter.query';
import {
  EventDetailResponseDto,
  EventListResponseDto,
  SimilarEventsResponseDto,
} from './dto/event-list-item.response.dto';
import { PromotionAllowanceResponseDto } from './dto/event-promotion.response.dto';
import {
  EventResponseDto,
  ParticipantEventInfoResponseDto,
} from './dto/event.response.dto';
import { ListEventsQuery } from './dto/list-events.query';
import { UpdateEventDto } from './dto/update-event.dto';
import { UpdateExternalSpotsDto } from './dto/update-external-spots.dto';
import { eventsValidationPipe } from './events-validation.pipe';

@ApiTags('events')
@Controller('events')
@UsePipes(eventsValidationPipe)
export class EventsController {
  constructor(
    private readonly eventsService: EventsService,
    private readonly friendEventsService: FriendEventsService,
    private readonly promotionsService: EventPromotionsService,
  ) {}

  // Public: browsing events needs no account (E2). A signed-in user does not
  // see the events of people blocked from them (#239).
  @Get()
  @UseGuards(OptionalUserGuard)
  @ApiOperation({
    summary:
      'List upcoming public events, soonest first or nearest first with lat and lng',
  })
  @ApiResponse({ status: 200, type: EventListResponseDto })
  @ApiResponse({
    status: 400,
    description: 'Invalid limit, offset or filter',
  })
  async list(
    @OptionalUser() user: Identity | undefined,
    @Query() query: ListEventsQuery,
  ): Promise<EventListResponseDto> {
    const page = await this.eventsService.getUpcomingPublicEvents(
      { limit: query.limit, offset: query.offset },
      {
        ...eventFilterOf(query),
        onlyWithFreeSpots: query.onlyWithFreeSpots,
        startsWithinHours: query.startsWithinHours,
        priceFrom: query.priceFrom,
        priceTo: query.priceTo,
        durationHoursFrom: query.durationHoursFrom,
        durationHoursTo: query.durationHoursTo,
        capacityFrom: query.capacityFrom,
        capacityTo: query.capacityTo,
        near:
          query.lat !== undefined && query.lng !== undefined
            ? { latitude: query.lat, longitude: query.lng }
            : undefined,
        around:
          query.aroundLat !== undefined &&
          query.aroundLng !== undefined &&
          query.radiusKm !== undefined
            ? {
                latitude: query.aroundLat,
                longitude: query.aroundLng,
                radiusKm: query.radiusKm,
              }
            : undefined,
      },
      undefined,
      user,
    );
    return EventListResponseDto.fromDomain(page);
  }

  @Post()
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create and publish an event organized by the signed-in user',
  })
  @ApiResponse({ status: 201, type: EventResponseDto })
  @ApiResponse({
    status: 400,
    description: 'Invalid input, broken rule between fields, or activity',
  })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  async create(
    @User() user: Identity,
    @Body() body: CreateEventDto,
  ): Promise<EventResponseDto> {
    const event = await this.eventsService.createEvent(user, {
      title: body.title,
      activityId: body.activityId,
      description: body.description,
      equipment: body.equipment,
      isAddressPublic: body.isAddressPublic,
      approvalMode: body.approvalMode,
      startAt: body.startAt,
      endAt: body.endAt,
      location: {
        street: body.location.street,
        city: body.location.city,
        postalCode: body.location.postalCode,
        country: body.location.country,
        placeName: body.location.placeName,
        // An explicit null (a client that sends "no position") means none.
        latitude: body.location.latitude ?? undefined,
        longitude: body.location.longitude ?? undefined,
      },
      minParticipants: body.minParticipants,
      maxParticipants: body.maxParticipants,
      externalOccupiedSpots: body.externalOccupiedSpots,
      contributionAmount: body.contributionAmount,
      contributionNote: body.contributionNote,
      contact: body.contact,
      externalChatUrl: body.externalChatUrl,
    });
    return EventResponseDto.fromDomain(event);
  }

  // The whole event as the organizer entered it, address included: the
  // public detail keeps that back.
  @Get(':id/manage')
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Get an event with every field, organizer only' })
  @ApiResponse({ status: 200, type: EventResponseDto })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({
    status: 404,
    description: 'Event not found, or not one of its organizers',
  })
  async getForOrganizer(
    @User() user: Identity,
    @Param('id') id: string,
  ): Promise<EventResponseDto> {
    const event = await this.eventsService.getManagedEvent(user, id);
    return EventResponseDto.fromDomain(event);
  }

  @Patch(':id/external-occupied-spots')
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @ApiOperation({
    summary:
      'Change the seats taken outside the app, until the event starts (F-05.6)',
  })
  @ApiResponse({ status: 200, type: EventResponseDto })
  @ApiResponse({
    status: 400,
    description:
      'Invalid number, or refused; `violations` says why: EVENT_NOT_CHANGEABLE, MAX_BELOW_OCCUPIED',
  })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({
    status: 404,
    description: 'Event not found, or not one of its organizers',
  })
  async updateExternalOccupiedSpots(
    @User() user: Identity,
    @Param('id') id: string,
    @Body() body: UpdateExternalSpotsDto,
  ): Promise<EventResponseDto> {
    const event = await this.eventsService.updateExternalOccupiedSpots(
      user,
      id,
      body.externalOccupiedSpots,
    );
    return EventResponseDto.fromDomain(event);
  }

  @Patch(':id')
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Edit an event that has not started (F-05.10)' })
  @ApiResponse({ status: 200, type: EventResponseDto })
  @ApiResponse({
    status: 400,
    description:
      'Invalid input, broken rule, event already started, or capacity below the occupied seats',
  })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({ status: 403, description: 'Not the organizer' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  async update(
    @User() user: Identity,
    @Param('id') id: string,
    @Body() body: UpdateEventDto,
  ): Promise<EventResponseDto> {
    const event = await this.eventsService.updateEvent(user, id, {
      title: body.title,
      activityId: body.activityId,
      description: body.description,
      equipment: body.equipment,
      venueType: body.venueType,
      isAddressPublic: body.isAddressPublic,
      approvalMode: body.approvalMode,
      startAt: body.startAt,
      endAt: body.endAt,
      location: body.location
        ? {
            street: body.location.street,
            city: body.location.city,
            postalCode: body.location.postalCode,
            country: body.location.country,
            placeName: body.location.placeName,
            latitude: body.location.latitude ?? undefined,
            longitude: body.location.longitude ?? undefined,
          }
        : undefined,
      minParticipants: body.minParticipants,
      maxParticipants: body.maxParticipants,
      externalOccupiedSpots: body.externalOccupiedSpots,
      contributionAmount: body.contributionAmount,
      contributionNote: body.contributionNote,
      contact: body.contact,
      externalChatUrl: body.externalChatUrl,
    });
    return EventResponseDto.fromDomain(event);
  }

  @Post(':id/cancel')
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a published event that has not started' })
  @ApiResponse({ status: 200, type: EventResponseDto })
  @ApiResponse({
    status: 400,
    description: 'Unknown reason, or the event cannot be cancelled',
  })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({ status: 403, description: 'Not the organizer' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  async cancel(
    @User() user: Identity,
    @Param('id') id: string,
    @Body() body: CancelEventDto,
  ): Promise<EventResponseDto> {
    const event = await this.eventsService.cancelEvent(user, id, {
      cancellationReasonId: body.cancellationReasonId,
      cancellationNote: body.cancellationNote,
    });
    return EventResponseDto.fromDomain(event);
  }

  // #298, ADR-0034: the main organizer tops the event with a promotion of
  // their premium month; it comes first in the lists until it starts.
  @Post(':id/promotion')
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Top an event I organize (HobbyHub Premium)' })
  @ApiResponse({
    status: 201,
    type: PromotionAllowanceResponseDto,
    description: 'Topped; what is left of the month',
  })
  @ApiResponse({
    status: 400,
    description:
      'Refused; `violations` says why: NOT_PREMIUM, NO_PROMOTION_LEFT, ALREADY_PROMOTED, EVENT_NOT_PROMOTABLE',
  })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({ status: 403, description: 'Not the main organizer' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  async promote(
    @User() user: Identity,
    @Param('id') id: string,
  ): Promise<PromotionAllowanceResponseDto> {
    return PromotionAllowanceResponseDto.fromDomain(
      await this.promotionsService.promoteEvent(user, id),
    );
  }

  // F-06.5: the part of the detail a visitor never gets.
  @Get(':id/participant-info')
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @ApiOperation({
    summary: 'Exact address and contacts, organizers and approved only',
  })
  @ApiResponse({ status: 200, type: ParticipantEventInfoResponseDto })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({ status: 403, description: 'No seat on this event' })
  @ApiResponse({ status: 404, description: 'Event not found or not public' })
  async participantInfo(
    @User() user: Identity,
    @Param('id') id: string,
  ): Promise<ParticipantEventInfoResponseDto> {
    const info = await this.eventsService.getParticipantInfo(user, id);
    return ParticipantEventInfoResponseDto.fromDomain(info);
  }

  // Events like this one, shown under the detail. Open to visitors; whoever
  // may not see the event gets the same 404 as the detail.
  @Get(':id/similar')
  @UseGuards(OptionalUserGuard)
  @ApiOperation({
    summary:
      'Up to 4 upcoming public events with a free seat that resemble this one',
  })
  @ApiResponse({ status: 200, type: SimilarEventsResponseDto })
  @ApiResponse({
    status: 404,
    description: 'Event not found, or not visible to the viewer',
  })
  async similar(
    @OptionalUser() user: Identity | undefined,
    @Param('id') id: string,
  ): Promise<SimilarEventsResponseDto> {
    const items = await this.eventsService.getSimilarEvents(id, user);
    return SimilarEventsResponseDto.fromDomain(items);
  }

  // Detail (F-02.4): the district and the city, and the exact address only
  // when the organizer made it public (#218, ADR-0029); otherwise it stays,
  // like the online link and the contacts, with the organizers and the people
  // with a seat (F-10.4, participant-info). Open to visitors; a group-only
  // event (F-07.2) only to its group's members and those holding a seat.
  @Get(':id')
  @UseGuards(OptionalUserGuard)
  @ApiOperation({ summary: 'Get an event the viewer may see' })
  @ApiResponse({ status: 200, type: EventDetailResponseDto })
  @ApiResponse({
    status: 404,
    description: 'Event not found, or not visible to the viewer',
  })
  async detail(
    @OptionalUser() user: Identity | undefined,
    @Param('id') id: string,
  ): Promise<EventDetailResponseDto> {
    // #226: with my friends on it, for a signed-in viewer.
    return EventDetailResponseDto.fromDomainWithFriends(
      await this.friendEventsService.getEventDetail(id, user),
    );
  }
}
