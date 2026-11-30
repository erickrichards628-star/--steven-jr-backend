import { Injectable, NotFoundException } from '@nestjs/common';
import { CampaignStatus, OrderStatus, Prisma, StaffStatus, TaskPriority } from '@prisma/client';
import { pageMeta } from '../../common/constants/pagination';
import { PrismaService } from '../../database/prisma.service';
import { CatalogService } from '../catalog/catalog.service';
import { CreateProductDto } from '../catalog/dto/create-product.dto';
import { CreateBlogPostDto, CreateCampaignDto, CreateEmployeeDto, CreateEventDto, CreatePromotionDto, CreateTaskDto, UpdateOrderStatusDto } from './dto/admin.dto';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService, private readonly catalog: CatalogService) {}

  async dashboard() {
    const [revenue, orders, customers, products, lowStock, recentOrders, topProducts] = await this.prisma.$transaction([
      this.prisma.order.aggregate({ _sum: { total: true }, where: { status: { not: 'CANCELLED' } } }),
      this.prisma.order.count(),
      this.prisma.user.count({ where: { roles: { some: { role: { code: 'CUSTOMER' } } } } }),
      this.prisma.product.count({ where: { archivedAt: null } }),
      this.prisma.product.findMany({ where: { archivedAt: null, stockCount: { lt: 10 } }, orderBy: { stockCount: 'asc' }, take: 10, include: { images: { orderBy: { position: 'asc' }, take: 1 } } }),
      this.prisma.order.findMany({ take: 10, orderBy: { createdAt: 'desc' }, include: { items: true } }),
      this.prisma.product.findMany({ where: { archivedAt: null, isBestSeller: true }, take: 10, orderBy: { reviewCount: 'desc' }, include: { images: { orderBy: { position: 'asc' }, take: 1 } } }),
    ]);
    const monthly = await this.monthlyMetrics();
    return { kpis: { totalRevenue: Number(revenue._sum.total ?? 0), totalOrders: orders, customers, products }, monthly, lowStock, recentOrders, topProducts };
  }

  async monthlyMetrics() {
    const rows = await this.prisma.$queryRaw<Array<{ month: string; revenue: Prisma.Decimal; orders: bigint }>>(Prisma.sql`SELECT TO_CHAR(DATE_TRUNC('month', "createdAt"), 'YYYY-MM') AS month, COALESCE(SUM(total), 0) AS revenue, COUNT(*)::bigint AS orders FROM "Order" WHERE status <> 'CANCELLED' GROUP BY 1 ORDER BY 1 DESC LIMIT 12`);
    return rows.map((row) => ({ month: row.month, revenue: Number(row.revenue), orders: Number(row.orders) }));
  }

  async listProducts(search?: string, page = 1, limit = 20) { const result = await this.catalog.listProducts({ q: search, page, limit, sort: 'newest' } as any); return result; }
  async createProduct(dto: CreateProductDto) { return this.catalog.createProduct(dto); }
  async updateProduct(id: string, data: Partial<CreateProductDto>) {
    const product = await this.prisma.product.findUniqueOrThrow({ where: { id } });
    const imagesToSave = (data.images && Array.isArray(data.images)) ? data.images : (data.image ? [data.image] : undefined);
    if (imagesToSave) {
      await this.prisma.productImage.deleteMany({ where: { productId: id } });
      if (imagesToSave.length > 0) {
        await this.prisma.productImage.createMany({
          data: imagesToSave.map((url, position) => ({ productId: id, url, position })),
        });
      }
    }
    return this.prisma.product.update({
      where: { id: product.id },
      data: {
        name: data.name,
        description: data.description,
        price: data.price,
        originalPrice: data.originalPrice,
        stockCount: data.stockCount,
        inStock: data.stockCount === undefined ? undefined : data.stockCount > 0,
        isFeatured: data.isFeatured,
        isNew: data.isNew,
        isBestSeller: data.isBestSeller,
        isOnSale: data.isOnSale,
        warranty: data.warranty,
        deliveryTime: data.deliveryTime,
      },
    });
  }
  async deleteProduct(id: string) { await this.prisma.product.update({ where: { id }, data: { archivedAt: new Date(), inStock: false, stockCount: 0 } }); return undefined; }
  async inventory() { const live = { archivedAt: null }; const [total, inStock, lowStock, outStock, products] = await this.prisma.$transaction([this.prisma.product.count({ where: live }), this.prisma.product.count({ where: { ...live, inStock: true } }), this.prisma.product.count({ where: { ...live, inStock: true, stockCount: { lt: 10 } } }), this.prisma.product.count({ where: { ...live, inStock: false } }), this.prisma.product.findMany({ where: live, orderBy: { stockCount: 'asc' }, include: { images: { orderBy: { position: 'asc' }, take: 1 } } })]); return { stats: { total, inStock, lowStock, outStock }, products }; }
  async restock(id: string, quantity: number) { const product = await this.prisma.product.update({ where: { id }, data: { stockCount: { increment: quantity }, inStock: true } }); return product; }

  async orders(search?: string, status?: OrderStatus, page = 1, limit = 20) {
    const where: Prisma.OrderWhereInput = { ...(status ? { status } : {}), ...(search ? { OR: [{ orderNumber: { contains: search, mode: 'insensitive' } }, { customerName: { contains: search, mode: 'insensitive' } }, { customerEmail: { contains: search, mode: 'insensitive' } }] } : {}) };
    const [data, total] = await this.prisma.$transaction([this.prisma.order.findMany({ where, include: { items: true }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }), this.prisma.order.count({ where })]);
    return { data, meta: pageMeta(page, limit, total) };
  }
  async order(id: string) { return this.prisma.order.findUniqueOrThrow({ where: { id }, include: { items: true, payments: true, shipment: { include: { events: true } }, statusHistory: true, invoice: true } }); }
  async updateOrder(id: string, dto: UpdateOrderStatusDto) { const order = await this.prisma.order.findUniqueOrThrow({ where: { id }, include: { shipment: true } }); const trackingNumber = dto.status === 'SHIPPED' && !order.trackingNumber ? `TRK${String(Date.now()).slice(-8)}` : order.trackingNumber; return this.prisma.$transaction(async (tx) => { const updated = await tx.order.update({ where: { id }, data: { status: dto.status, trackingNumber, statusHistory: { create: { status: dto.status, note: dto.note } }, ...(dto.status === 'SHIPPED' && !order.shipment ? { shipment: { create: { trackingNumber: trackingNumber!, events: { create: { status: 'SHIPPED', label: 'Shipped', description: dto.note } } } } } : {}) }, include: { items: true, shipment: { include: { events: true } } } }); await tx.notification.create({ data: { userId: order.userId, type: 'ORDER', title: 'Order updated', message: `${order.orderNumber} is now ${dto.status}` } }); return updated; }); }

  async customers(search?: string, page = 1, limit = 20) { const where: Prisma.UserWhereInput = { roles: { some: { role: { code: 'CUSTOMER' } } }, ...(search ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { email: { contains: search, mode: 'insensitive' } }] } : {}) }; const [users, total] = await this.prisma.$transaction([this.prisma.user.findMany({ where, include: { _count: { select: { orders: true, reviews: true } }, orders: { select: { total: true } }, addresses: { where: { isDefault: true }, take: 1 } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }), this.prisma.user.count({ where })]); return { data: users.map((user) => ({ ...user, passwordHash: undefined, totalOrders: user._count.orders, totalSpent: user.orders.reduce((sum, order) => sum + Number(order.total), 0), address: user.addresses[0] })), meta: pageMeta(page, limit, total) }; }
  async reviews(status?: string) { return this.prisma.review.findMany({ where: status ? { status: status as any } : {}, include: { product: { select: { id: true, name: true } } }, orderBy: { createdAt: 'desc' } }); }
  async moderateReview(id: string, status: 'APPROVED' | 'REJECTED') { const review = await this.prisma.review.update({ where: { id }, data: { status } }); const aggregate = await this.prisma.review.aggregate({ where: { productId: review.productId, status: 'APPROVED' }, _avg: { rating: true }, _count: { _all: true } }); await this.prisma.product.update({ where: { id: review.productId }, data: { rating: aggregate._avg.rating ?? 0, reviewCount: aggregate._count._all } }); return review; }

  async promotions() { return this.prisma.coupon.findMany({ where: { archivedAt: null }, orderBy: { validUntil: 'asc' } }); }
  async createPromotion(dto: CreatePromotionDto) { return this.prisma.coupon.create({ data: { ...dto, code: dto.code.toUpperCase(), validUntil: new Date(dto.validUntil) } }); }
  async updatePromotion(id: string, data: Partial<CreatePromotionDto>) { return this.prisma.coupon.update({ where: { id }, data: { ...data, validUntil: data.validUntil ? new Date(data.validUntil) : undefined, code: data.code?.toUpperCase() } }); }
  async deletePromotion(id: string) { await this.prisma.coupon.update({ where: { id }, data: { active: false, archivedAt: new Date() } }); return undefined; }

  async blogs() { return this.prisma.blogPost.findMany({ orderBy: { createdAt: 'desc' } }); }
  async createBlog(dto: CreateBlogPostDto) {
    const slug = `${dto.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${Date.now()}`;
    return this.prisma.blogPost.create({ data: { ...dto, slug, readTime: dto.readTime ?? 5, published: dto.published ?? true } });
  }
  async updateBlog(id: string, data: Partial<CreateBlogPostDto>) { return this.prisma.blogPost.update({ where: { id }, data }); }
  async deleteBlog(id: string) { await this.prisma.blogPost.delete({ where: { id } }); return undefined; }

  async employees() { return this.prisma.employee.findMany({ orderBy: { name: 'asc' } }); }
  async createEmployee(dto: CreateEmployeeDto) { return this.prisma.employee.create({ data: { ...dto, status: dto.status ?? StaffStatus.ACTIVE } }); }
  async updateEmployee(id: string, data: Partial<CreateEmployeeDto>) { return this.prisma.employee.update({ where: { id }, data }); }
  async deleteEmployee(id: string) { await this.prisma.employee.delete({ where: { id } }); return undefined; }
  async campaigns() { return this.prisma.campaign.findMany({ orderBy: { createdAt: 'desc' } }); }
  async createCampaign(dto: CreateCampaignDto) { return this.prisma.campaign.create({ data: { ...dto, status: dto.status ?? CampaignStatus.DRAFT } }); }
  async updateCampaign(id: string, data: Partial<CreateCampaignDto>) { return this.prisma.campaign.update({ where: { id }, data }); }
  async deleteCampaign(id: string) { await this.prisma.campaign.delete({ where: { id } }); return undefined; }
  async tasks() { return this.prisma.task.findMany({ orderBy: [{ done: 'asc' }, { dueAt: 'asc' }] }); }
  async createTask(dto: CreateTaskDto) { return this.prisma.task.create({ data: { ...dto, dueAt: dto.dueAt ? new Date(dto.dueAt) : undefined } }); }
  async updateTask(id: string, data: { done?: boolean; title?: string; priority?: TaskPriority; dueAt?: string; assignee?: string }) { return this.prisma.task.update({ where: { id }, data: { ...data, dueAt: data.dueAt ? new Date(data.dueAt) : undefined } }); }
  async deleteTask(id: string) { await this.prisma.task.delete({ where: { id } }); return undefined; }
  async events(from?: string, to?: string) { return this.prisma.calendarEvent.findMany({ where: { ...(from || to ? { startsAt: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) } } : {}) }, orderBy: { startsAt: 'asc' } }); }
  async createEvent(dto: CreateEventDto) { return this.prisma.calendarEvent.create({ data: { ...dto, startsAt: new Date(dto.startsAt), endsAt: dto.endsAt ? new Date(dto.endsAt) : undefined } }); }
  async updateEvent(id: string, data: Partial<CreateEventDto>) { return this.prisma.calendarEvent.update({ where: { id }, data: { ...data, startsAt: data.startsAt ? new Date(data.startsAt) : undefined, endsAt: data.endsAt ? new Date(data.endsAt) : undefined } }); }
  async deleteEvent(id: string) { await this.prisma.calendarEvent.delete({ where: { id } }); return undefined; }
  async activity() { return this.prisma.activityLog.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }); }
  async adminNotifications() { return this.prisma.notification.findMany({ where: { userId: null }, orderBy: { createdAt: 'desc' } }); }
  async markAdminNotifications() { return this.prisma.notification.updateMany({ where: { userId: null, read: false }, data: { read: true } }); }
  async settings() { const items = await this.prisma.storeSetting.findMany(); return { ...Object.fromEntries(items.map((item) => [item.key, item.value])), currency: 'KES' }; }
  async updateSettings(data: Record<string, unknown>) { const normalized = { ...data, currency: 'KES' }; await this.prisma.$transaction(Object.entries(normalized).map(([key, value]) => this.prisma.storeSetting.upsert({ where: { key }, update: { value: value as Prisma.InputJsonValue }, create: { key, value: value as Prisma.InputJsonValue } }))); return this.settings(); }
  async sales() {
    const [orders, paid, paymentRows, categoryRows] = await Promise.all([
      this.prisma.order.count(),
      this.prisma.order.aggregate({ where: { status: { notIn: ['CANCELLED', 'REFUNDED'] } }, _sum: { total: true }, _avg: { total: true } }),
      this.prisma.$queryRaw<Array<{ name: string; value: bigint }>>(Prisma.sql`SELECT "paymentMethod" AS name, COUNT(*)::bigint AS value FROM "Order" WHERE status NOT IN ('CANCELLED', 'REFUNDED') GROUP BY "paymentMethod" ORDER BY value DESC`),
      this.prisma.$queryRaw<Array<{ name: string; sales: bigint }>>(Prisma.sql`SELECT c.name, COALESCE(SUM(oi.quantity), 0)::bigint AS sales FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId" JOIN "Product" p ON p.id = oi."productId" JOIN "Category" c ON c.id = p."categoryId" WHERE o.status NOT IN ('CANCELLED', 'REFUNDED') GROUP BY c.name ORDER BY sales DESC`),
    ]);
    return {
      totalOrders: orders,
      totalSales: Number(paid._sum.total ?? 0),
      averageOrderValue: Number(paid._avg.total ?? 0),
      paymentBreakdown: paymentRows.map((row) => ({ name: row.name, value: Number(row.value) })),
      categoryBreakdown: categoryRows.map((row) => ({ name: row.name, sales: Number(row.sales) })),
    };
  }
}
