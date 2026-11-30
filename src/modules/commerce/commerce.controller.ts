import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { OrderStatus } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ParseIdPipe } from '../../common/pipes/parse-id.pipe';
import { successResponse } from '../../common/interfaces/api-response.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthUser } from '../auth/interfaces/jwt-payload.interface';
import { CommerceService } from './commerce.service';
import { AddressDto } from './dto/address.dto';
import { CartItemDto } from './dto/cart-item.dto';
import { ValidateCouponDto } from './dto/coupon.dto';
import { CreateOrderDto } from './dto/order.dto';

@ApiTags('Customer Commerce')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class CommerceController {
  constructor(private readonly commerce: CommerceService) {}
  @Get('addresses') async addresses(@CurrentUser() user: AuthUser) { return successResponse('Addresses fetched successfully', await this.commerce.addresses(user.sub)); }
  @Post('addresses') async createAddress(@CurrentUser() user: AuthUser, @Body() dto: AddressDto) { return successResponse('Address created successfully', await this.commerce.createAddress(user.sub, dto)); }
  @Patch('addresses/:id') async updateAddress(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: string, @Body() dto: AddressDto) { return successResponse('Address updated successfully', await this.commerce.updateAddress(user.sub, id, dto)); }
  @Delete('addresses/:id') async deleteAddress(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: string) { await this.commerce.deleteAddress(user.sub, id); return successResponse('Address deleted successfully'); }

  @Get('cart') async cart(@CurrentUser() user: AuthUser) { return successResponse('Cart fetched successfully', await this.commerce.cart(user.sub)); }
  @Post('cart/items') async addCart(@CurrentUser() user: AuthUser, @Body() dto: CartItemDto) { return successResponse('Item added to cart successfully', await this.commerce.addCartItem(user.sub, dto)); }
  @Patch('cart/items/:id') async updateCart(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: string, @Body('quantity') quantity: number) { return successResponse('Cart updated successfully', await this.commerce.updateCartItem(user.sub, id, quantity)); }
  @Delete('cart/items/:id') async removeCart(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: string) { return successResponse('Item removed from cart successfully', await this.commerce.removeCartItem(user.sub, id)); }
  @Delete('cart') async clearCart(@CurrentUser() user: AuthUser) { return successResponse('Cart cleared successfully', await this.commerce.clearCart(user.sub)); }

  @Get('wishlist') async wishlist(@CurrentUser() user: AuthUser) { return successResponse('Wishlist fetched successfully', await this.commerce.wishlist(user.sub)); }
  @Post('wishlist/items/:productId') async wishlistToggle(@CurrentUser() user: AuthUser, @Param('productId', ParseIdPipe) productId: string) { return successResponse('Wishlist updated successfully', await this.commerce.toggleWishlist(user.sub, productId)); }

  @Get('coupons') async coupons() { return successResponse('Coupons fetched successfully', await this.commerce.activeCoupons()); }
  @Post('orders') async createOrder(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto) { return successResponse('Order created successfully', await this.commerce.createOrder(user.sub, dto)); }
  @Get('orders') async orders(@CurrentUser() user: AuthUser, @Query('status') status?: OrderStatus) { return successResponse('Orders fetched successfully', await this.commerce.orders(user.sub, status)); }
  @Get('orders/:id') async order(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: string) { return successResponse('Order fetched successfully', await this.commerce.order(user.sub, id)); }
  @Post('orders/:id/cancel') async cancel(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: string) { return successResponse('Order cancelled successfully', await this.commerce.cancel(user.sub, id)); }
  @Get('orders/:id/invoice') async invoice(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: string) { const order = await this.commerce.order(user.sub, id); return successResponse('Invoice fetched successfully', order); }
  @Get('invoices') async invoices(@CurrentUser() user: AuthUser) { return successResponse('Invoices fetched successfully', await this.commerce.invoices(user.sub)); }
  @Get('notifications') async notifications(@CurrentUser() user: AuthUser) { return successResponse('Notifications fetched successfully', await this.commerce.notifications(user.sub)); }
  @Patch('notifications/:id/read') async read(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: string) { return successResponse('Notification marked as read', await this.commerce.markNotification(user.sub, id)); }
  @Post('notifications/read-all') async readAll(@CurrentUser() user: AuthUser) { return successResponse('Notifications marked as read', await this.commerce.markAllNotifications(user.sub)); }
}
