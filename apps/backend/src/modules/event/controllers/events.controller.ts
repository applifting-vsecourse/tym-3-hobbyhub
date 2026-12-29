import { EventToppingsService } from '@/modules/event/services/event-toppings.service';
import { EventsService } from '@/modules/event/services/events.service';
import { FriendEventsService } from '@/modules/event/services/friend-events.service';
import { OptionalUser, User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import { OptionalUserGuard } from '@/shared/auth/guards/optional-user.guard';
import { eventFilterOf } from '@/shared/dto/event-filter.query';
import {
  EventDetailResponseDto,
  EventListResponseDto,
  SimilarEventsResponseDto,
} from '@/shared/dto/event-list-item.response.dto';
import {
  EventResponseDto,
  ParticipantEventInfoResponseDto,
} from '@/shared/dto/event.response.dto';
import {
  ApiEventInvite,
  EventInvite,
} from '@/shared/event-invite/event-invite.decorator';
import {
  Body,
  Controller,
  Delete,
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
import { ToppingAllowanceResponseDto } from './dto/event-topping.response.dto';
import { InviteLinkResponseDto } from './dto/invite-link.response.dto';
import { ListEventsQuery } from './dto/list-events.query';
import { ToppingCheckoutResponseDto } from './dto/topping-checkout.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { UpdateExternalSpotsDto } from './dto/update-external-spots.dto';
import { eventsValidationPipe } from './events-validation.pipe';

const INVITE_LINK_REFUSED =
  'No invite link to manage; `violations` says why: EVENT_NOT_PRIVATE, EVENT_OVER';

@ApiTags('events')
@Controller('events')
@UsePipes(eventsValidationPipe)
export class EventsController {
  constructor(
    private readonly eventsService: EventsService,
    private readonly friendEventsService: FriendEventsService,
    private readonly toppingsService: EventToppingsService,
  ) {}

  // Public: browsing events needs no account (E2). A signed-in user does not
  // see the events of people blocked from them.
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
    description:
      'Invalid input, broken rule between fields, or activity; `violations` says PREMIUM_REQUIRED for a private event without premium, and EVENT_LIMIT_REACHED when the user has too many events on without it, with them in `details.events`',
  })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  async create(
    @User() user: Identity,
    @Body() body: CreateEventDto,
  ): Promise<EventResponseDto> {
    const event = await this.eventsService.createEvent(user, {
      visibility: body.visibility,
      title: body.title,
      activityId: body.activityId,
      description: body.description,
      equipment: body.equipment,
      isAddressPublic: body.isAddressPublic,
      approvalMode: body.approvalMode,
      allowsSubstitutes: body.allowsSubstitutes ?? true,
      maxSubstitutes: body.maxSubstitutes ?? null,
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
      externalGroups: body.externalGroups,
      contributionAmount: body.contributionAmount,
      contributionNote: body.contributionNote,
      contact: body.contact,
      externalChatUrl: body.externalChatUrl,
      imageUrl: body.imageUrl,
      accessNote: body.accessNote,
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

  // ADR-0035: the invite link of a private event. Only here does the
  // token ever leave the server, and only to the organizers.
  @Get(':id/invite-link')
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Invite link of a private event, organizers only' })
  @ApiResponse({ status: 200, type: InviteLinkResponseDto })
  @ApiResponse({ status: 400, description: INVITE_LINK_REFUSED })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({
    status: 404,
    description: 'Event not found, or not one of its organizers',
  })
  async inviteLink(
    @User() user: Identity,
    @Param('id') id: string,
  ): Promise<InviteLinkResponseDto> {
    return { token: await this.eventsService.getInviteToken(user, id) };
  }

  @Post(':id/invite-link')
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Make a new invite link; the old one stops working at once',
  })
  @ApiResponse({ status: 200, type: InviteLinkResponseDto })
  @ApiResponse({ status: 400, description: INVITE_LINK_REFUSED })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({
    status: 404,
    description: 'Event not found, or not one of its organizers',
  })
  async renewInviteLink(
    @User() user: Identity,
    @Param('id') id: string,
  ): Promise<InviteLinkResponseDto> {
    return { token: await this.eventsService.renewInviteToken(user, id) };
  }

  @Delete(':id/invite-link')
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Turn the invite link off' })
  @ApiResponse({ status: 204, description: 'The link no longer works' })
  @ApiResponse({ status: 400, description: INVITE_LINK_REFUSED })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({
    status: 404,
    description: 'Event not found, or not one of its organizers',
  })
  async disableInviteLink(
    @User() user: Identity,
    @Param('id') id: string,
  ): Promise<void> {
    await this.eventsService.disableInviteToken(user, id);
  }

  @Patch(':id/external-occupied-spots')
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @ApiOperation({
    summary:
      'Change the seats taken outside the app and who those people are, until the event starts',
  })
  @ApiResponse({ status: 200, type: EventResponseDto })
  @ApiResponse({
    status: 400,
    description:
      'Invalid input, or refused; `violations` says why: EVENT_NOT_CHANGEABLE, MAX_BELOW_OCCUPIED, EXTERNAL_GROUPS_ABOVE_OCCUPIED (the groups hold more people than the seats)',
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
      {
        externalOccupiedSpots: body.externalOccupiedSpots,
        externalGroups: body.externalGroups,
      },
    );
    return EventResponseDto.fromDomain(event);
  }

  @Patch(':id')
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @ApiOperation({
    summary:
      'Edit an event that has not started, by any of its organizers (ADR-0005)',
  })
  @ApiResponse({ status: 200, type: EventResponseDto })
  @ApiResponse({
    status: 400,
    description:
      'Invalid input, broken rule, event already started, capacity below the occupied seats, or groups outside the app holding more people than their seats',
  })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({
    status: 404,
    description: 'Event not found, or not one of its organizers',
  })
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
      allowsSubstitutes: body.allowsSubstitutes ?? true,
      maxSubstitutes: body.maxSubstitutes ?? null,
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
      externalGroups: body.externalGroups,
      contributionAmount: body.contributionAmount,
      contributionNote: body.contributionNote,
      contact: body.contact,
      externalChatUrl: body.externalChatUrl,
      imageUrl: body.imageUrl,
      accessNote: body.accessNote,
    });
    return EventResponseDto.fromDomain(event);
  }

  @Post(':id/cancel')
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Cancel a published event that has not started, by its main organizer (ADR-0005)',
  })
  @ApiResponse({ status: 200, type: EventResponseDto })
  @ApiResponse({
    status: 400,
    description: 'Unknown reason, or the event cannot be cancelled',
  })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({ status: 403, description: 'A co-organizer, not the main one' })
  @ApiResponse({
    status: 404,
    description: 'Event not found, or not one of its organizers',
  })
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

  // ADR-0037: the main organizer tops the event with a topping of
  // their premium month; it comes first in the lists until it starts.
  @Post(':id/topping')
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Top an event I organize (HobbyHub Premium)' })
  @ApiResponse({
    status: 201,
    type: ToppingAllowanceResponseDto,
    description: 'Topped; what is left of the month',
  })
  @ApiResponse({
    status: 400,
    description:
      'Refused; `violations` says why: NOT_PREMIUM, NO_TOPPING_LEFT, ALREADY_TOPPED, EVENT_NOT_TOPPABLE',
  })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({ status: 403, description: 'A co-organizer, not the main one' })
  @ApiResponse({
    status: 404,
    description: 'Event not found, or not one of its organizers',
  })
  async topEvent(
    @User() user: Identity,
    @Param('id') id: string,
  ): Promise<ToppingAllowanceResponseDto> {
    return ToppingAllowanceResponseDto.fromDomain(
      await this.toppingsService.topEvent(user, id),
    );
  }

  // ADR-0038: once the month's toppings are spent, the main organizer
  // pays for one more at the gateway, which sends them back to the event.
  @Post(':id/topping/checkout')
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      "Start paying for one more topping of an event I organize; go to the gateway's page next",
  })
  @ApiResponse({ status: 201, type: ToppingCheckoutResponseDto })
  @ApiResponse({
    status: 400,
    description:
      'Refused; `violations` says why: NOT_PREMIUM, INCLUDED_TOPPING_LEFT, ALREADY_TOPPED, EVENT_NOT_TOPPABLE',
  })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({ status: 403, description: 'A co-organizer, not the main one' })
  @ApiResponse({
    status: 404,
    description: 'Event not found, or not one of its organizers',
  })
  startToppingCheckout(
    @User() user: Identity,
    @Param('id') id: string,
  ): Promise<ToppingCheckoutResponseDto> {
    return this.toppingsService.startCheckout(user, id);
  }

  // The part of the detail a visitor never gets.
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
  @ApiEventInvite()
  async similar(
    @OptionalUser() user: Identity | undefined,
    @Param('id') id: string,
    @EventInvite() invite: string | undefined,
  ): Promise<SimilarEventsResponseDto> {
    const items = await this.eventsService.getSimilarEvents(
      id,
      user,
      undefined,
      invite,
    );
    return SimilarEventsResponseDto.fromDomain(items);
  }

  // Detail: the district and the city, and the exact address only
  // when the organizer made it public (ADR-0029); otherwise it stays,
  // like the online link and the contacts, with the organizers and the people
  // with a seat (participant-info). Open to visitors; a group-only
  // event only to its group's members and those holding a seat, a
  // private one to those and to whoever has its invite link.
  @Get(':id')
  @UseGuards(OptionalUserGuard)
  @ApiOperation({ summary: 'Get an event the viewer may see' })
  @ApiResponse({ status: 200, type: EventDetailResponseDto })
  @ApiResponse({
    status: 404,
    description: 'Event not found, or not visible to the viewer',
  })
  @ApiEventInvite()
  async detail(
    @OptionalUser() user: Identity | undefined,
    @Param('id') id: string,
    @EventInvite() invite: string | undefined,
  ): Promise<EventDetailResponseDto> {
    // With my friends on it, for a signed-in viewer.
    return EventDetailResponseDto.fromDomainWithFriends(
      await this.friendEventsService.getEventDetail(
        id,
        user,
        undefined,
        invite,
      ),
    );
  }
}
