import { HealthService } from '@/modules/welcome/services/health.service';
import { Config } from '@/shared/config/config.service';
import { apiValidationPipe } from '@/shared/http/api-validation-pipe';
import { Controller, Get, UsePipes } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';
import { WelcomeDto } from './dto/welcome.dto';

@Controller()
@UsePipes(apiValidationPipe())
export class WelcomeController {
  constructor(
    private readonly config: Config,
    private readonly health: HealthService,
  ) {}

  @Get('/')
  @ApiOperation({
    summary: 'Welcome message',
    description:
      'Welcome message including name, description, version and useful links',
  })
  async getWelcomeMessage(): Promise<WelcomeDto> {
    return {
      message: `Welcome to ${this.config.name}`,
      name: this.config.name,
      description: this.config.description,
      version: this.config.version,
      healthCheck: '/api/health',
      restApi: '/api',
      swaggerDocs: '/api/docs',
      authEndpointsDocs: '/api/auth/reference',
    };
  }

  @Get('/health')
  @ApiOperation({
    summary: 'Health check',
    description: 'Whether the backend can serve requests: it asks the database',
  })
  @ApiOkResponse({ description: 'Ready to serve' })
  @ApiServiceUnavailableResponse({
    description: 'The database does not answer (`DATABASE_UNAVAILABLE`)',
  })
  async getHealth(): Promise<{ status: string }> {
    await this.health.check();
    return { status: 'ok' };
  }
}
