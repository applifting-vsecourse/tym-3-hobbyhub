import { AddressInfo } from 'node:net';
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpStatus,
  INestApplication,
  NotFoundException,
  Post,
  UsePipes,
} from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { IsString } from 'class-validator';
import { apiError } from './api-error';
import { ApiErrorFilter } from './api-error.filter';
import { apiValidationPipe } from './api-validation-pipe';

class ProbeDto {
  @IsString()
  title!: string;
}

@Controller('probe')
class ProbeController {
  @Get('shaped')
  shaped(): never {
    throw apiError(
      HttpStatus.BAD_REQUEST,
      ['EVENT_FULL', 'EMAIL_NOT_VERIFIED'],
      {
        details: { capacity: 10 },
      },
    );
  }

  @Get('sentence')
  sentence(): never {
    throw new NotFoundException('Event not found');
  }

  @Get('bare')
  bare(): never {
    throw new ForbiddenException();
  }

  @Get('violations')
  violations(): never {
    // Not made by apiError(), but naming its reasons as it does.
    throw new BadRequestException({
      message: ['Full'],
      violations: ['EVENT_FULL'],
    });
  }

  @Get('crash')
  crash(): never {
    throw new Error('connection refused at 10.0.0.5');
  }

  @Get('client-error')
  clientError(): never {
    // Not Nest's, but with the status of the client's mistake, as body-parser
    // and other Express middleware throw them.
    throw Object.assign(new Error('request entity too large'), {
      statusCode: 413,
    });
  }

  @Post('validated')
  @UsePipes(apiValidationPipe())
  validated(@Body() body: ProbeDto): ProbeDto {
    return body;
  }
}

describe('ApiErrorFilter', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProbeController],
      providers: [{ provide: APP_FILTER, useClass: ApiErrorFilter }],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.listen(0);
    baseUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await app.close();
  });

  const call = async (
    path: string,
    init?: RequestInit,
  ): Promise<{ status: number; body: unknown }> => {
    const response = await fetch(`${baseUrl}/probe/${path}`, init);
    return { status: response.status, body: await response.json() };
  };

  it('passes on what apiError() made', async () => {
    expect(await call('shaped')).toEqual({
      status: 400,
      body: {
        statusCode: 400,
        code: 'EVENT_FULL',
        violations: ['EVENT_FULL', 'EMAIL_NOT_VERIFIED'],
        message: 'EVENT_FULL, EMAIL_NOT_VERIFIED',
        details: { capacity: 10 },
      },
    });
  });

  it('gives a bare sentence the code of its status', async () => {
    expect(await call('sentence')).toEqual({
      status: 404,
      body: {
        statusCode: 404,
        code: 'NOT_FOUND',
        violations: ['NOT_FOUND'],
        message: 'Event not found',
      },
    });
  });

  it('gives an exception with no message the code of its status', async () => {
    expect(await call('bare')).toMatchObject({
      status: 403,
      body: {
        code: 'FORBIDDEN',
        violations: ['FORBIDDEN'],
        message: 'Forbidden',
      },
    });
  });

  it('takes the code from the violations of a body that lists them', async () => {
    expect(await call('violations')).toMatchObject({
      status: 400,
      body: { code: 'EVENT_FULL', violations: ['EVENT_FULL'], message: 'Full' },
    });
  });

  it('answers a refused DTO as VALIDATION_FAILED', async () => {
    expect(
      await call('validated', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: 1 }),
      }),
    ).toMatchObject({
      status: 400,
      body: {
        code: 'VALIDATION_FAILED',
        details: { fields: { title: ['isString'] } },
      },
    });
  });

  it("answers another library's client error with its status, not as a crash", async () => {
    expect(await call('client-error')).toEqual({
      status: 413,
      body: {
        statusCode: 413,
        code: 'PAYLOAD_TOO_LARGE',
        violations: ['PAYLOAD_TOO_LARGE'],
        message: 'request entity too large',
      },
    });
  });

  it('answers a body over the limit of the JSON parser as 413', async () => {
    expect(
      await call('validated', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: 'A'.repeat(200_000) }),
      }),
    ).toMatchObject({ status: 413, body: { code: 'PAYLOAD_TOO_LARGE' } });
  });

  it('keeps what crashed out of the answer', async () => {
    expect(await call('crash')).toEqual({
      status: 500,
      body: {
        statusCode: 500,
        code: 'INTERNAL_SERVER_ERROR',
        violations: ['INTERNAL_SERVER_ERROR'],
        message: 'Internal server error',
      },
    });
  });
});
