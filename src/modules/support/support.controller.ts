import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { successResponse } from '../../common/interfaces/api-response.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthUser } from '../auth/interfaces/jwt-payload.interface';
import { AssistantMessageDto, ContactMessageDto, NewsletterDto, SupportMessageDto } from './dto/support.dto';
import { SupportService } from './support.service';

@ApiTags('Support and Public Forms')
@Controller()
export class SupportController {
  constructor(private readonly support: SupportService) {}
  @Post('contact/messages') async contact(@Body() dto: ContactMessageDto) { return successResponse('Message sent successfully', await this.support.contact(dto)); }
  @Post('newsletter/subscribers') async newsletter(@Body() dto: NewsletterDto) { return successResponse('Subscription saved successfully', await this.support.newsletter(dto)); }
  @Post('assistant/messages') async assistant(@CurrentUser() user: AuthUser | undefined, @Body() dto: AssistantMessageDto) { return successResponse('Assistant response generated successfully', await this.support.assistant(user?.sub, dto)); }
  @Get('support/conversations') @ApiBearerAuth() @UseGuards(JwtAuthGuard) async conversations(@CurrentUser() user: AuthUser) { return successResponse('Support conversations fetched successfully', await this.support.conversations(user.sub)); }
  @Post('support/messages') @ApiBearerAuth() @UseGuards(JwtAuthGuard) async message(@CurrentUser() user: AuthUser, @Body() dto: SupportMessageDto) { return successResponse('Support message sent successfully', await this.support.sendSupportMessage(user.sub, undefined, dto)); }
}
