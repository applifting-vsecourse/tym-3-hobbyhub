import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsString, MaxLength, ValidateNested } from 'class-validator';
import { apiError, codeOfStatus, VALIDATION_FAILED } from './api-error';
import { apiValidationPipe } from './api-validation-pipe';

describe('apiError', () => {
  it('makes the first violation the code', () => {
    const error = apiError(HttpStatus.BAD_REQUEST, [
      'EVENT_FULL',
      'EMAIL_NOT_VERIFIED',
    ]);

    expect(error.getResponse()).toEqual({
      statusCode: 400,
      code: 'EVENT_FULL',
      violations: ['EVENT_FULL', 'EMAIL_NOT_VERIFIED'],
      message: 'EVENT_FULL, EMAIL_NOT_VERIFIED',
    });
  });

  it('keeps the English message and the details it is given', () => {
    const error = apiError(HttpStatus.CONFLICT, ['ACCOUNT_BLOCKED'], {
      message: 'The only organizer of something still running',
      details: { blockers: [{ kind: 'EVENT', id: 'e1' }] },
    });

    expect(error.getResponse()).toMatchObject({
      code: 'ACCOUNT_BLOCKED',
      message: 'The only organizer of something still running',
      details: { blockers: [{ kind: 'EVENT', id: 'e1' }] },
    });
  });

  it("writes the module's sentence of each code into the message", () => {
    const error = apiError(HttpStatus.BAD_REQUEST, ['SELF', 'UNKNOWN'], {
      messages: { SELF: 'You cannot do this to yourself' },
    });

    expect(error.getResponse()).toMatchObject({
      message: 'You cannot do this to yourself, UNKNOWN',
    });
  });

  it('falls back to the code of the status when no reason is given', () => {
    expect(apiError(HttpStatus.NOT_FOUND, []).getResponse()).toMatchObject({
      code: 'NOT_FOUND',
      violations: ['NOT_FOUND'],
    });
  });

  it("is Nest's own exception of its status, so callers can still tell them apart", () => {
    expect(apiError(HttpStatus.BAD_REQUEST, ['X'])).toBeInstanceOf(
      BadRequestException,
    );
    expect(apiError(HttpStatus.NOT_FOUND, ['X'])).toBeInstanceOf(
      NotFoundException,
    );
    expect(apiError(HttpStatus.CONFLICT, ['X'])).toBeInstanceOf(
      ConflictException,
    );
    const tooMany = apiError(HttpStatus.TOO_MANY_REQUESTS, ['X']);
    expect(tooMany).toBeInstanceOf(HttpException);
    expect(tooMany.getStatus()).toBe(429);
  });
});

describe('codeOfStatus', () => {
  it.each([
    [400, 'BAD_REQUEST'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [429, 'TOO_MANY_REQUESTS'],
    [500, 'INTERNAL_SERVER_ERROR'],
    [599, 'ERROR'],
  ])('%i is %s', (status, code) => {
    expect(codeOfStatus(status)).toBe(code);
  });
});

class AddressDto {
  @IsString()
  @MaxLength(5)
  street!: string;
}

class ProbeDto {
  @IsString()
  @MaxLength(3)
  title!: string;

  @IsInt()
  capacity!: number;

  @ValidateNested()
  @Type(() => AddressDto)
  address!: AddressDto;
}

describe('apiValidationPipe', () => {
  const refusalOf = async (body: Record<string, unknown>): Promise<unknown> => {
    try {
      await apiValidationPipe().transform(body, {
        type: 'body',
        metatype: ProbeDto,
      });
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      return (error as BadRequestException).getResponse();
    }
    throw new Error('The pipe let the body through');
  };

  it('answers a refused DTO as VALIDATION_FAILED, with each field and its constraints', async () => {
    const body = await refusalOf({
      title: 'Too long',
      capacity: 'many',
      address: { street: 'Long street' },
    });

    expect(body).toMatchObject({
      statusCode: 400,
      code: VALIDATION_FAILED,
      violations: [VALIDATION_FAILED],
      details: {
        fields: {
          title: ['maxLength'],
          capacity: ['isInt'],
          'address.street': ['maxLength'],
        },
      },
    });
    expect((body as { message: string }).message).toContain(
      'title must be shorter than or equal to 3 characters',
    );
  });

  it('refuses a field the DTO does not know', async () => {
    expect(
      await refusalOf({
        title: 'Ok',
        capacity: 1,
        address: { street: 'A' },
        admin: true,
      }),
    ).toMatchObject({
      code: VALIDATION_FAILED,
      details: { fields: { admin: ['whitelistValidation'] } },
    });
  });
});
