import { eventsValidationPipe } from '@/modules/event/controllers/events-validation.pipe';
import { BadRequestException } from '@nestjs/common';
import { CreateEventDto } from './create-event.dto';

const validBody = {
  title: 'Čtvrteční florbal',
  activityId: 'a1',
  description: 'Rekreační hra pro mírně pokročilé.',
  isAddressPublic: false,
  approvalMode: 'MANUAL',
  startAt: '2030-01-15T18:00:00.000Z',
  endAt: '2030-01-15T19:30:00.000Z',
  location: {
    street: 'Chabařovická 4',
    city: 'Praha 8',
    postalCode: '182 00',
    country: 'Česko',
  },
  minParticipants: 8,
  maxParticipants: 12,
  externalOccupiedSpots: 4,
};

// What the endpoint does with a request body before the handler sees it.
const validate = (body: Record<string, unknown>): Promise<CreateEventDto> =>
  eventsValidationPipe.transform(body, {
    type: 'body',
    metatype: CreateEventDto,
  }) as Promise<CreateEventDto>;

describe('CreateEventDto', () => {
  describe('through the endpoint pipe', () => {
    it('parses dates, trims text and drops blank optional fields', async () => {
      const dto = await validate({
        ...validBody,
        title: '  Čtvrteční florbal ',
        equipment: '   ',
        contributionAmount: 80,
        contributionNote: ' platí se na místě ',
        location: { ...validBody.location, placeName: '  ' },
      });

      expect(dto).toMatchObject({
        title: 'Čtvrteční florbal',
        equipment: undefined,
        contributionAmount: 80,
        contributionNote: 'platí se na místě',
        location: { ...validBody.location, placeName: undefined },
      });
      expect(dto.startAt).toEqual(new Date(validBody.startAt));
      expect(dto.endAt).toEqual(new Date(validBody.endAt));
    });

    it('is public unless the organizer says private', async () => {
      await expect(validate(validBody)).resolves.toMatchObject({
        visibility: 'PUBLIC',
      });
      await expect(
        validate({ ...validBody, visibility: 'PRIVATE' }),
      ).resolves.toMatchObject({ visibility: 'PRIVATE' });
    });

    it.each(['GROUP_ONLY', 'SECRET', null])(
      'refuses the visibility %s',
      async (visibility) => {
        await expect(
          validate({ ...validBody, visibility }),
        ).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    it('refuses an invite token, which the server makes', async () => {
      await expect(
        validate({ ...validBody, inviteToken: 'x' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('takes the position of an address picked from the suggestions', async () => {
      const dto = await validate({
        ...validBody,
        location: {
          ...validBody.location,
          latitude: '50.1297',
          longitude: 14.4421,
        },
      });

      expect(dto.location.latitude).toBe(50.1297);
      expect(dto.location.longitude).toBe(14.4421);
    });

    it('takes an address without a position', async () => {
      const dto = await validate(validBody);

      expect(dto.location.latitude).toBeUndefined();
      expect(dto.location.longitude).toBeUndefined();
    });

    it('takes a blank position as none, not as the point 0,0', async () => {
      const dto = await validate({
        ...validBody,
        location: { ...validBody.location, latitude: '', longitude: '' },
      });

      expect(dto.location.latitude).toBeUndefined();
      expect(dto.location.longitude).toBeUndefined();
    });

    it.each([
      ['a latitude off the globe', { latitude: 91, longitude: 14.4 }],
      ['a longitude off the globe', { latitude: 50.1, longitude: 181 }],
      [
        'a position that is no number',
        { latitude: 'sever', longitude: 'východ' },
      ],
    ])('refuses %s', async (_name, position) => {
      await expect(
        validate({
          ...validBody,
          location: { ...validBody.location, ...position },
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it.each(['status', 'visibility', 'organizerId', 'publishedAt'])(
      'refuses %s, which the server decides',
      async (field) => {
        await expect(
          validate({ ...validBody, [field]: 'x' }),
        ).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    // ADR-0029: a new event is at a place; the organizer only says who
    // sees its exact address. ONLINE waits for the PO (ADR-0006).
    it('refuses a kind of venue, online or not', async () => {
      for (const venueType of ['ONLINE', 'PLACE', 'PUBLIC_VENUE']) {
        await expect(
          validate({ ...validBody, venueType }),
        ).rejects.toBeInstanceOf(BadRequestException);
      }
    });

    it.each([true, false])(
      'takes whether the address is public (%s)',
      async (isAddressPublic) => {
        await expect(
          validate({ ...validBody, isAddressPublic }),
        ).resolves.toMatchObject({ isAddressPublic });
      },
    );

    it.each([undefined, 'yes', 1])(
      'refuses a missing or not boolean choice of the address (%s)',
      async (isAddressPublic) => {
        await expect(
          validate({ ...validBody, isAddressPublic }),
        ).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    it.each(['AUTOMATIC', 'MANUAL'])(
      'takes the approval mode %s',
      async (approvalMode) => {
        await expect(
          validate({ ...validBody, approvalMode }),
        ).resolves.toMatchObject({ approvalMode });
      },
    );

    it.each([undefined, 'INSTANT'])(
      'refuses the approval mode %s',
      async (approvalMode) => {
        await expect(
          validate({ ...validBody, approvalMode }),
        ).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    // ADR-0051
    it('leaves the substitutes to the defaults when they are left out', async () => {
      const dto = await validate(validBody);
      expect(dto.allowsSubstitutes).toBeUndefined();
      expect(dto.maxSubstitutes).toBeUndefined();
    });

    it.each([
      [{ allowsSubstitutes: false }],
      [{ allowsSubstitutes: true, maxSubstitutes: 1 }],
      [{ maxSubstitutes: 99 }],
      [{ maxSubstitutes: null }],
    ])('takes the substitutes %j', async (substitutes) => {
      await expect(
        validate({ ...validBody, ...substitutes }),
      ).resolves.toMatchObject(substitutes);
    });

    it.each([
      [{ allowsSubstitutes: 'ano' }],
      [{ maxSubstitutes: 0 }],
      [{ maxSubstitutes: 100 }],
      [{ maxSubstitutes: 2.5 }],
    ])('refuses the substitutes %j', async (substitutes) => {
      await expect(
        validate({ ...validBody, ...substitutes }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('refuses a date that is not a date', async () => {
      await expect(
        validate({ ...validBody, startAt: 'čtvrtek večer' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it.each([
      ['a missing address', { location: undefined }],
      [
        'an address without a city',
        { location: { ...validBody.location, city: ' ' } },
      ],
    ])('refuses %s', async (_, override) => {
      await expect(
        validate({ ...validBody, ...override }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it.each([
      ['a fractional number of people', { minParticipants: 7.5 }],
      ['a minimum of zero', { minParticipants: 0 }],
      ['negative occupied seats', { externalOccupiedSpots: -1 }],
      // The groups outside the app, one field at a time.
      ['groups that are not a list', { externalGroups: 'muži' }],
      ['a group without a gender', { externalGroups: [{ age: 25, count: 3 }] }],
      [
        'a group of another gender',
        { externalGroups: [{ gender: 'OTHER', age: 25, count: 3 }] },
      ],
      [
        'a group younger than 18',
        { externalGroups: [{ gender: 'MALE', age: 17, count: 3 }] },
      ],
      [
        'a group older than 99',
        { externalGroups: [{ gender: 'MALE', age: 100, count: 3 }] },
      ],
      [
        'a group of nobody',
        { externalGroups: [{ gender: 'MALE', age: 25, count: 0 }] },
      ],
      [
        'a fractional group',
        { externalGroups: [{ gender: 'MALE', age: 25, count: 1.5 }] },
      ],
      [
        'more than 50 groups',
        {
          externalGroups: Array.from({ length: 51 }, () => ({
            gender: 'MALE',
            age: 25,
            count: 1,
          })),
        },
      ],
      [
        'an unknown field in a group',
        {
          externalGroups: [{ gender: 'MALE', age: 25, count: 1, name: 'Petr' }],
        },
      ],
      ['a negative contribution', { contributionAmount: -1 }],
      [
        'a contribution with more than two decimals',
        { contributionAmount: 1.234 },
      ],
    ])('refuses %s', async (_, override) => {
      await expect(
        validate({ ...validBody, ...override }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    // ADR-0039: whether they fit into the seats is the service's rule.
    it('takes groups of people outside the app, and none', async () => {
      const externalGroups = [
        { gender: 'MALE', age: 18, count: 3 },
        { gender: 'FEMALE', age: 99, count: 1 },
      ];
      await expect(
        validate({ ...validBody, externalGroups }),
      ).resolves.toMatchObject({ externalGroups });
      await expect(
        validate({ ...validBody, externalGroups: [] }),
      ).resolves.toMatchObject({ externalGroups: [] });
      await expect(validate(validBody)).resolves.not.toHaveProperty(
        'externalGroups',
      );
    });

    it.each([
      ['an e-mail', ' org@example.com ', 'org@example.com'],
      ['a phone', '+420 777 123 456', '+420 777 123 456'],
    ])('keeps %s as the contact', async (_, sent, kept) => {
      await expect(
        validate({ ...validBody, contact: sent }),
      ).resolves.toMatchObject({ contact: kept });
    });

    it('keeps a chat link, and drops a blank chat link and contact', async () => {
      await expect(
        validate({
          ...validBody,
          externalChatUrl: ' https://chat.whatsapp.com/abc ',
          contact: '+420 777 123 456',
        }),
      ).resolves.toMatchObject({
        externalChatUrl: 'https://chat.whatsapp.com/abc',
        contact: '+420 777 123 456',
      });
      await expect(
        validate({ ...validBody, externalChatUrl: '  ', contact: ' ' }),
      ).resolves.toMatchObject({
        externalChatUrl: undefined,
        contact: undefined,
      });
    });

    it('takes the id of a cover or an own WebP picture, or none', async () => {
      await expect(
        validate({ ...validBody, imageUrl: 'florbal' }),
      ).resolves.toMatchObject({ imageUrl: 'florbal' });
      const own = 'data:image/webp;base64,UklGRg==';
      await expect(
        validate({ ...validBody, imageUrl: own }),
      ).resolves.toMatchObject({ imageUrl: own });
      await expect(
        validate({ ...validBody, imageUrl: null }),
      ).resolves.toMatchObject({ imageUrl: null });
      await expect(validate(validBody)).resolves.not.toHaveProperty(
        'imageUrl',
        expect.anything(),
      );
    });

    it.each([
      ['a link as the photo', { imageUrl: 'https://example.com/a.png' }],
      ['a PNG data URL', { imageUrl: 'data:image/png;base64,iVBORw0KGgo=' }],
      ['a script as the photo', { imageUrl: 'javascript:alert(1)' }],
      ['an empty photo', { imageUrl: '' }],
      [
        'a picture over 2 MB',
        { imageUrl: 'data:image/webp;base64,' + 'A'.repeat(2796228) },
      ],
    ])('refuses %s', async (_, override) => {
      await expect(
        validate({ ...validBody, ...override }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('takes a note on how to get in, trimmed, and none when blank', async () => {
      await expect(
        validate({ ...validBody, accessNote: ' Kód 1234,\n2. patro ' }),
      ).resolves.toMatchObject({ accessNote: 'Kód 1234,\n2. patro' });
      await expect(
        validate({ ...validBody, accessNote: '   ' }),
      ).resolves.toMatchObject({ accessNote: undefined });
    });

    it('refuses a note over 500 characters', async () => {
      await expect(
        validate({ ...validBody, accessNote: 'a'.repeat(501) }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        validate({ ...validBody, accessNote: 'a'.repeat(500) }),
      ).resolves.toMatchObject({ accessNote: 'a'.repeat(500) });
    });

    it.each([
      [
        'a chat link that is not http(s)',
        { externalChatUrl: 'javascript:alert(1)' },
      ],
      [
        'a chat link without a protocol',
        { externalChatUrl: 'chat.whatsapp.com/abc' },
      ],
      ['text that is no contact', { contact: 'call me' }],
      ['an e-mail without an at sign', { contact: 'org.example.com' }],
      ['a link as the contact', { contact: 'https://example.com/@jana.novak' }],
      ['a date as the contact', { contact: '2026-11-06' }],
      ['dashes as the contact', { contact: '1------' }],
    ])('refuses %s', async (_, override) => {
      await expect(
        validate({ ...validBody, ...override }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    // The database counts characters, not UTF-16 units.
    it('counts an emoji as one character', async () => {
      await expect(
        validate({ ...validBody, title: '🏀🏀' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        validate({ ...validBody, title: '🏀'.repeat(80) }),
      ).resolves.toMatchObject({ title: '🏀'.repeat(80) });
      await expect(
        validate({ ...validBody, title: '🏀'.repeat(81) }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
