import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CommerceController } from './commerce.controller';
import { GuestOrderController } from './guest-order.controller';
import { PublicCouponController } from './public-coupon.controller';
import { CommerceService } from './commerce.service';
import { MpesaController } from './mpesa.controller';
import { MpesaService } from './mpesa.service';

@Module({ imports: [AuthModule], controllers: [CommerceController, GuestOrderController, PublicCouponController, MpesaController], providers: [CommerceService, MpesaService], exports: [CommerceService] })
export class CommerceModule {}
