import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, PaymentMethod, PaymentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AddressDto } from './dto/address.dto';
import { CartItemDto } from './dto/cart-item.dto';
import { CreateOrderDto } from './dto/order.dto';
import { MpesaService } from './mpesa.service';

@Injectable()
export class CommerceService {
  constructor(private readonly prisma: PrismaService, private readonly mpesa: MpesaService) {}

  async addresses(userId: string) { return this.prisma.address.findMany({ where: { userId }, orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }] }); }

  async createAddress(userId: string, dto: AddressDto) {
    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      const hasDefault = await tx.address.count({ where: { userId, isDefault: true } });
      return tx.address.create({ data: { ...dto, userId, isDefault: dto.isDefault ?? hasDefault === 0 } });
    });
  }

  async updateAddress(userId: string, id: string, dto: AddressDto) {
    return this.prisma.$transaction(async (tx) => {
      await tx.address.findFirstOrThrow({ where: { id, userId } });
      if (dto.isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      return tx.address.update({ where: { id }, data: dto });
    });
  }

  async deleteAddress(userId: string, id: string) { await this.prisma.address.deleteMany({ where: { id, userId } }); return undefined; }

  async cart(userId: string) {
    const cart = await this.prisma.cart.findFirst({ where: { userId }, include: { items: { include: { product: { include: { images: { orderBy: { position: 'asc' }, take: 1 } } } } } } });
    return cart ? this.serializeCart(cart) : { items: [], subtotal: 0, count: 0 };
  }

  async addCartItem(userId: string, dto: CartItemDto) {
    const product = await this.prisma.product.findFirst({ where: { id: dto.productId, archivedAt: null } });
    if (!product) throw new NotFoundException('Product not found');
    if (!product.inStock || product.stockCount < dto.quantity) throw new BadRequestException('Requested quantity is not available');
    const cart = await this.prisma.cart.upsert({ where: { userId: userId as string }, update: {}, create: { userId } });
    const variant = dto.variant ?? '';
    const existing = await this.prisma.cartItem.findFirst({ where: { cartId: cart.id, productId: dto.productId, variant } });
    if (existing) await this.prisma.cartItem.update({ where: { id: existing.id }, data: { quantity: { increment: dto.quantity } } });
    else await this.prisma.cartItem.create({ data: { cartId: cart.id, productId: dto.productId, quantity: dto.quantity, variant } });
    return this.cart(userId);
  }

  async updateCartItem(userId: string, id: string, quantity: number) {
    if (quantity < 1) throw new BadRequestException('Quantity must be at least one');
    const cart = await this.prisma.cart.findUnique({ where: { userId }, select: { id: true } });
    if (!cart) throw new NotFoundException('Cart not found');
    await this.prisma.cartItem.updateMany({ where: { id, cartId: cart.id }, data: { quantity } });
    return this.cart(userId);
  }

  async removeCartItem(userId: string, id: string) {
    const cart = await this.prisma.cart.findUnique({ where: { userId }, select: { id: true } });
    if (cart) await this.prisma.cartItem.deleteMany({ where: { id, cartId: cart.id } });
    return this.cart(userId);
  }

  async clearCart(userId: string) { const cart = await this.prisma.cart.findUnique({ where: { userId }, select: { id: true } }); if (cart) await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } }); return { items: [], subtotal: 0, count: 0 }; }

  async wishlist(userId: string) {
    const list = await this.prisma.wishlist.findUnique({ where: { userId }, include: { items: { include: { product: { include: { images: { orderBy: { position: 'asc' }, take: 1 } } } } } } });
    return list?.items.map((item) => ({ id: item.id, productId: item.productId, slug: item.product.slug, name: item.product.name, price: Number(item.product.price), image: item.product.images[0]?.url })) ?? [];
  }

  async toggleWishlist(userId: string, productId: string) {
    await this.prisma.product.findFirstOrThrow({ where: { id: productId, archivedAt: null } });
    const list = await this.prisma.wishlist.upsert({ where: { userId }, update: {}, create: { userId } });
    const existing = await this.prisma.wishlistItem.findUnique({ where: { wishlistId_productId: { wishlistId: list.id, productId } } });
    if (existing) await this.prisma.wishlistItem.delete({ where: { id: existing.id } }); else await this.prisma.wishlistItem.create({ data: { wishlistId: list.id, productId } });
    return this.wishlist(userId);
  }

  async validateCoupon(code: string, subtotal = 0) {
    const coupon = await this.prisma.coupon.findFirst({ where: { code: code.trim().toUpperCase(), active: true, archivedAt: null, validUntil: { gte: new Date() } } });
    if (!coupon) throw new BadRequestException('Coupon is invalid or expired');
    const discount = coupon.type === 'fixed' ? Math.min(Number(coupon.discount), subtotal) : subtotal * Number(coupon.discount) / 100;
    return { id: coupon.id, code: coupon.code, type: coupon.type, discount: Number(coupon.discount), discountAmount: Number(discount) };
  }

  async activeCoupons() {
    return this.prisma.coupon.findMany({ where: { active: true, archivedAt: null, validUntil: { gte: new Date() } }, orderBy: { validUntil: 'asc' } });
  }

  async createOrder(userId: string | undefined, dto: CreateOrderDto) {
    if (!dto.items.length) throw new BadRequestException('At least one order item is required');
    if (dto.paymentMethod === PaymentMethod.MPESA && !dto.mpesaPhone) throw new BadRequestException('An M-Pesa phone number is required for this payment method');

    const identifiers = dto.items.map((item) => item.productId);
    const products = await this.prisma.product.findMany({
      where: { archivedAt: null, OR: [{ id: { in: identifiers } }, { slug: { in: identifiers } }, { sku: { in: identifiers } }] },
      include: { images: { orderBy: { position: 'asc' }, take: 1 } },
    });
    if (products.length !== dto.items.length) throw new BadRequestException('One or more products do not exist');

    const lines = dto.items.map((item) => {
      const product = products.find((candidate) => candidate.id === item.productId || candidate.slug === item.productId || candidate.sku === item.productId)!;
      if (!product) throw new BadRequestException('One or more products do not exist');
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || product.stockCount < quantity || !product.inStock) {
        throw new BadRequestException(`Product ${product.name} is not available in the requested quantity`);
      }
      return { product, quantity };
    });

    const subtotal = lines.reduce((sum, line) => sum + Number(line.product.price) * line.quantity, 0);
    const shipping = subtotal > 1000 ? 0 : 50;
    const tax = subtotal * 0.08;
    let discount = 0;
    let couponId: string | undefined;

    if (dto.couponCode) {
      const coupon = await this.prisma.coupon.findFirst({
        where: { code: dto.couponCode.trim().toUpperCase(), active: true, archivedAt: null, validUntil: { gte: new Date() } },
      });
      if (!coupon) throw new BadRequestException('Coupon is invalid or expired');
      couponId = coupon.id;
      discount = coupon.type === 'fixed' ? Math.min(Number(coupon.discount), subtotal) : (subtotal * Number(coupon.discount)) / 100;
    }

    const total = subtotal + shipping + tax - discount;
    const orderNumber = `SJNR-${String(Date.now()).slice(-8)}`;

    const order = await this.prisma.$transaction(
      async (tx) => {
        const created = await tx.order.create({
          data: {
            orderNumber,
            userId,
            couponId,
            status: OrderStatus.PENDING,
            subtotal,
            shipping,
            tax,
            discount,
            total,
            paymentMethod: dto.paymentMethod as PaymentMethod,
            customerName: `${dto.shipping.firstName} ${dto.shipping.lastName}`,
            customerEmail: dto.shipping.email,
            customerPhone: dto.shipping.phone,
            shippingName: `${dto.shipping.firstName} ${dto.shipping.lastName}`,
            shippingAddress: dto.shipping.address,
            shippingCity: dto.shipping.city,
            shippingCountry: dto.shipping.country,
            shippingZip: dto.shipping.zip,
            items: {
              create: lines.map(({ product, quantity }) => ({
                productId: product.id,
                name: product.name,
                image: product.images[0]?.url,
                price: product.price,
                quantity,
              })),
            },
            payments: { create: { method: dto.paymentMethod as PaymentMethod, amount: total } },
            statusHistory: {
              create: {
                status: OrderStatus.PENDING,
                note: dto.paymentMethod === PaymentMethod.MPESA ? 'Awaiting M-Pesa payment' : 'Order placed',
              },
            },
            invoice: { create: { number: `INV-${orderNumber}` } },
          },
          include: { items: true, payments: true, invoice: true },
        });

        for (const line of lines) {
          const update = await tx.product.updateMany({
            where: { id: line.product.id, stockCount: { gte: line.quantity } },
            data: { stockCount: { decrement: line.quantity } },
          });
          if (update.count !== 1) throw new BadRequestException(`Stock changed for ${line.product.name}; please retry`);
        }

        if (couponId && userId) {
          await tx.couponRedemption.create({ data: { couponId, userId, orderId: created.id } });
        }
        if (userId) {
          await tx.notification.create({
            data: { userId, type: 'ORDER', title: 'Order placed', message: `${orderNumber} is awaiting payment confirmation` },
          });
        }
        return created;
      },
      { timeout: 30000, maxWait: 10000 },
    );

    if (dto.paymentMethod !== PaymentMethod.MPESA) return this.serializeOrder(order);
    try {
      const stk = await this.mpesa.initiateStkPush({
        phone: dto.mpesaPhone ?? dto.shipping.phone,
        amount: Number(order.total),
        accountReference: order.orderNumber,
        transactionDesc: `Order ${order.orderNumber}`,
      });
      await this.prisma.payment.updateMany({ where: { orderId: order.id, method: PaymentMethod.MPESA }, data: { providerRef: stk.checkoutRequestId } });
      return {
        ...this.serializeOrder(order),
        payment: { status: 'PENDING', checkoutRequestId: stk.checkoutRequestId, customerMessage: stk.customerMessage ?? 'Enter your M-Pesa PIN on your phone' },
      };
    } catch (error) {
      await this.prisma.$transaction(
        async (tx) => {
          await tx.payment.updateMany({ where: { orderId: order.id, method: PaymentMethod.MPESA }, data: { status: PaymentStatus.FAILED } });
          await tx.order.update({
            where: { id: order.id },
            data: { status: OrderStatus.CANCELLED, statusHistory: { create: { status: OrderStatus.CANCELLED, note: 'M-Pesa payment request could not be started' } } },
          });
          for (const item of order.items) {
            await tx.product.updateMany({ where: { id: item.productId }, data: { stockCount: { increment: item.quantity }, inStock: true } });
          }
        },
        { timeout: 30000, maxWait: 10000 },
      );
      throw error;
    }
  }

  async orders(userId: string, status?: OrderStatus) { const data = await this.prisma.order.findMany({ where: { userId, ...(status ? { status } : {}) }, include: { items: true, shipment: { include: { events: { orderBy: { occurredAt: 'asc' } } } } }, orderBy: { createdAt: 'desc' } }); return data.map((item) => this.serializeOrder(item)); }
  async order(userId: string, id: string) { const item = await this.prisma.order.findFirst({ where: { id, userId }, include: { items: true, shipment: { include: { events: { orderBy: { occurredAt: 'asc' } } } }, invoice: true } }); if (!item) throw new NotFoundException('Order not found'); return this.serializeOrder(item); }
  async track(orderNumber: string) { const item = await this.prisma.order.findUnique({ where: { orderNumber }, include: { items: true, shipment: { include: { events: { orderBy: { occurredAt: 'asc' } } } } } }); if (!item) throw new NotFoundException('Order not found'); return this.serializeOrder(item); }
  async paymentStatus(orderNumber: string, checkoutRequestId?: string) {
    const order = await this.prisma.order.findUnique({ where: { orderNumber }, include: { payments: { where: { method: PaymentMethod.MPESA }, orderBy: { createdAt: 'desc' }, take: 1 } } });
    if (!order) throw new NotFoundException('Order not found');
    const payment = order.payments[0];
    if (checkoutRequestId && payment?.providerRef !== checkoutRequestId) throw new NotFoundException('Payment request not found');
    return { orderNumber: order.orderNumber, orderStatus: order.status, paymentStatus: payment?.status ?? PaymentStatus.PENDING, checkoutRequestId: payment?.providerRef ?? checkoutRequestId };
  }

  async handleMpesaCallback(payload: unknown) {
    const callback = (payload as any)?.Body?.stkCallback;
    const checkoutRequestId = callback?.CheckoutRequestID;
    if (!checkoutRequestId) return;
    const payment = await this.prisma.payment.findFirst({ where: { providerRef: checkoutRequestId, method: PaymentMethod.MPESA }, include: { order: { include: { items: true } } } });
    if (!payment || payment.status !== PaymentStatus.PENDING) return;
    const resultCode = Number(callback.ResultCode);
    const metadata = Object.fromEntries(((callback.CallbackMetadata?.Item ?? []) as Array<{ Name?: string; Value?: unknown }>).filter((item) => item.Name).map((item) => [item.Name, item.Value]));
    const amountMatches = metadata.Amount !== undefined && Number(metadata.Amount) === Math.round(Number(payment.amount));
    const success = resultCode === 0 && amountMatches;
    const resultDescription = success ? 'M-Pesa payment confirmed' : callback.ResultDesc ?? (resultCode === 0 ? 'M-Pesa payment amount could not be verified' : 'M-Pesa payment was not completed');
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.payment.updateMany({ where: { id: payment.id, status: PaymentStatus.PENDING }, data: { status: success ? PaymentStatus.PAID : PaymentStatus.FAILED } });
      if (!claimed.count) return;
      if (success) {
        if (payment.order.status === OrderStatus.PENDING) await tx.order.update({ where: { id: payment.orderId }, data: { status: OrderStatus.PROCESSING, statusHistory: { create: { status: OrderStatus.PROCESSING, note: 'M-Pesa payment confirmed' } } } });
        if (payment.order.userId) await tx.notification.create({ data: { userId: payment.order.userId, type: 'ORDER', title: 'Payment confirmed', message: `Payment for ${payment.order.orderNumber} was confirmed` } });
      } else {
        if (payment.order.status === OrderStatus.PENDING) {
          await tx.order.update({ where: { id: payment.orderId }, data: { status: OrderStatus.CANCELLED, statusHistory: { create: { status: OrderStatus.CANCELLED, note: resultDescription } } } });
          for (const item of payment.order.items) await tx.product.update({ where: { id: item.productId }, data: { stockCount: { increment: item.quantity }, inStock: true } });
        }
        if (payment.order.userId) await tx.notification.create({ data: { userId: payment.order.userId, type: 'ORDER', title: 'Payment failed', message: `Payment for ${payment.order.orderNumber} was not completed` } });
      }
    });
  }
  async cancel(userId: string, id: string) { const order = await this.prisma.order.findFirstOrThrow({ where: { id, userId } }); if (!['PENDING', 'PROCESSING'].includes(order.status)) throw new BadRequestException('This order can no longer be cancelled'); return this.prisma.order.update({ where: { id }, data: { status: 'CANCELLED', statusHistory: { create: { status: 'CANCELLED', note: 'Cancelled by customer' } } } }); }
  async invoices(userId: string) { const data = await this.prisma.invoice.findMany({ where: { order: { userId } }, include: { order: true }, orderBy: { issuedAt: 'desc' } }); return data.map((invoice) => ({ ...invoice, amount: Number(invoice.order.total), orderNumber: invoice.order.orderNumber })); }

  async notifications(userId: string) { return this.prisma.notification.findMany({ where: { OR: [{ userId }, { userId: null }] }, orderBy: { createdAt: 'desc' } }); }
  async markNotification(userId: string, id: string) { return this.prisma.notification.updateMany({ where: { id, OR: [{ userId }, { userId: null }] }, data: { read: true } }); }
  async markAllNotifications(userId: string) { return this.prisma.notification.updateMany({ where: { OR: [{ userId }, { userId: null }], read: false }, data: { read: true } }); }

  private serializeCart(cart: any) { const items = cart.items.map((item: any) => ({ id: item.id, productId: item.productId, name: item.product.name, price: Number(item.product.price), image: item.product.images[0]?.url, quantity: item.quantity, variant: item.variant || undefined })); return { items, subtotal: items.reduce((sum: number, item: any) => sum + item.price * item.quantity, 0), count: items.reduce((sum: number, item: any) => sum + item.quantity, 0) }; }
  private serializeOrder(order: any) { return { ...order, date: order.createdAt, total: Number(order.total), subtotal: Number(order.subtotal), shipping: Number(order.shipping), tax: Number(order.tax), discount: Number(order.discount), customerId: order.userId, customerName: order.customerName, customerEmail: order.customerEmail, paymentMethod: order.paymentMethod, shippingAddress: `${order.shippingAddress}, ${order.shippingCity}, ${order.shippingCountry}`, items: order.items.map((item: any) => ({ ...item, price: Number(item.price) })) }; }
}
