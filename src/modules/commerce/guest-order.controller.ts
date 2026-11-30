import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { successResponse } from '../../common/interfaces/api-response.interface';
import { CreateOrderDto } from './dto/order.dto';
import { CommerceService } from './commerce.service';

@ApiTags('Guest Checkout')
@Controller('orders')
export class GuestOrderController {
  constructor(private readonly commerce: CommerceService) {}

  @Post('guest')
  async create(@Body() dto: CreateOrderDto) {
    return successResponse('Guest order created successfully', await this.commerce.createOrder(undefined, dto));
  }

  @Get('track/:orderNumber')
  async track(@Param('orderNumber') orderNumber: string) {
    return successResponse('Order tracking fetched successfully', await this.commerce.track(orderNumber));
  }

  @Get(':orderNumber/payment-status')
  async paymentStatus(@Param('orderNumber') orderNumber: string, @Query('checkoutRequestId') checkoutRequestId?: string) {
    return successResponse('Payment status fetched successfully', await this.commerce.paymentStatus(orderNumber, checkoutRequestId));
  }
}
