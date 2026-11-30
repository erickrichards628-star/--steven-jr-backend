import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { successResponse } from '../../common/interfaces/api-response.interface';
import { CommerceService } from './commerce.service';
import { ValidateCouponDto } from './dto/coupon.dto';

@ApiTags('Guest Commerce')
@Controller()
export class PublicCouponController {
  constructor(private readonly commerce: CommerceService) {}

  @Post('coupons/validate')
  async validate(@Body() dto: ValidateCouponDto) {
    return successResponse('Coupon validated successfully', await this.commerce.validateCoupon(dto.code, dto.subtotal ?? 0));
  }
}
