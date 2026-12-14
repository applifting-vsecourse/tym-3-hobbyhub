import { Config } from '@/shared/config/config.service';
import { apiValidationPipe } from '@/shared/http/api-validation-pipe';
import { Controller, Get, UsePipes } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { WelcomeDto } from './dto/welcome.dto';

@Controller()
@UsePipes(apiValidationPipe())
export class WelcomeController {
  constructor(private readonly config: Config) {}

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
  @ApiOperation({ summary: 'Health check' })
  async getHealth(): Promise<{ status: string }> {
    return { status: 'ok' };
  }
}
