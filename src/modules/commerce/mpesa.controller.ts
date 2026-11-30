import { Body, Controller, Post } from '@nestjs/common';
import { CommerceService } from './commerce.service';

@Controller()
export class MpesaController {
  constructor(private readonly commerce: CommerceService) {}

  @Post('payments/mpesa/callback')
  async callback(@Body() payload: unknown) {
    await this.commerce.handleMpesaCallback(payload);
    return { ResultCode: 0, ResultDesc: 'Accepted' };
  }
}
