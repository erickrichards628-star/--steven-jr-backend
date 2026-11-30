import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { pageMeta } from '../../common/constants/pagination';
import { PrismaService } from '../../database/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductQueryDto } from './dto/product-query.dto';
import { CreateReviewDto } from './dto/review.dto';
import { CatalogRepository } from './catalog.repository';

const productInclude = {
  brand: true,
  material: true,
  category: true,
  subcategory: true,
  images: { orderBy: { position: 'asc' as const } },
  features: { orderBy: { position: 'asc' as const } },
  colors: { include: { color: true } },
  tags: { include: { tag: true } },
};

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService, private readonly repository: CatalogRepository) {}

  async listProducts(query: ProductQueryDto) {
    const where: Prisma.ProductWhereInput = {
      archivedAt: null,
      ...(query.q ? { OR: [{ name: { contains: query.q, mode: 'insensitive' } }, { description: { contains: query.q, mode: 'insensitive' } }, { category: { name: { contains: query.q, mode: 'insensitive' } } }] } : {}),
      ...(query.category ? { category: { slug: query.category } } : {}),
      ...(query.materials?.length ? { material: { name: { in: query.materials } } } : {}),
      ...(query.brands?.length ? { brand: { name: { in: query.brands } } } : {}),
      ...(query.colors?.length ? { colors: { some: { color: { name: { in: query.colors } } } } } : {}),
      ...(query.minPrice !== undefined || query.maxPrice !== undefined ? { price: { ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}), ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}) } } : {}),
      ...(query.inStock !== undefined ? { inStock: query.inStock } : {}),
    };
    const orderBy: Prisma.ProductOrderByWithRelationInput = query.sort === 'price-low' ? { price: 'asc' } : query.sort === 'price-high' ? { price: 'desc' } : query.sort === 'rating' ? { rating: 'desc' } : query.sort === 'newest' ? { createdAt: 'desc' } : { isFeatured: 'desc' };
    const [items, total] = await this.prisma.$transaction([
      this.repository.findProducts({ where, include: productInclude, orderBy, skip: (query.page - 1) * query.limit, take: query.limit }),
      this.repository.countProducts(where),
    ]);
    return { data: items.map((item) => this.serializeProduct(item)), meta: pageMeta(query.page, query.limit, total) };
  }

  async getProduct(slug: string) {
    const product = await this.repository.findProduct({ where: { slug, archivedAt: null }, include: productInclude });
    if (!product) throw new NotFoundException('Product not found');
    return this.serializeProduct(product);
  }

  async listCategories() {
    const categories = await this.prisma.category.findMany({ include: { _count: { select: { products: true } }, children: true }, orderBy: { name: 'asc' } });
    return categories.map((category) => ({ ...category, productCount: category._count.products, subcategories: category.children.map((child) => child.name), _count: undefined, children: undefined }));
  }

  async getCategory(slug: string) {
    const category = await this.prisma.category.findUnique({ where: { slug }, include: { _count: { select: { products: true } }, children: true } });
    if (!category) throw new NotFoundException('Category not found');
    return { ...category, productCount: category._count.products, subcategories: category.children.map((child) => child.name), _count: undefined, children: undefined };
  }

  async faqs() { return this.prisma.fAQ.findMany({ where: { published: true }, orderBy: { position: 'asc' } }); }
  async services() { return this.prisma.service.findMany({ include: { features: { orderBy: { position: 'asc' } } } }); }
  async projects() { return this.prisma.project.findMany({ include: { images: { orderBy: { position: 'asc' } } }, orderBy: { year: 'desc' } }); }

  async storeInfo() {
    const keys = ['storeName', 'contactEmail', 'contactPhone', 'contactAddress', 'contactHours', 'whatsapp', 'branches', 'policies'];
    const settings = await this.prisma.storeSetting.findMany({ where: { key: { in: keys } } });
    return Object.fromEntries(settings.map((setting) => [setting.key, setting.value]));
  }

  async listReviews(productIdOrSlug: string) {
    const product = await this.prisma.product.findFirst({ where: { OR: [{ id: productIdOrSlug }, { slug: productIdOrSlug }] }, select: { id: true } });
    if (!product) throw new NotFoundException('Product not found');
    return this.prisma.review.findMany({ where: { productId: product.id, status: 'APPROVED' }, orderBy: { createdAt: 'desc' } });
  }

  async createReview(productIdOrSlug: string, userId: string, dto: CreateReviewDto) {
    const product = await this.prisma.product.findFirst({ where: { OR: [{ id: productIdOrSlug }, { slug: productIdOrSlug }] } });
    if (!product) throw new NotFoundException('Product not found');
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    return this.prisma.review.create({ data: { productId: product.id, userId, author: user.name, avatar: user.avatar, rating: dto.rating, title: dto.title, comment: dto.comment, verified: false } });
  }

  async listBlogs(query?: { q?: string; category?: string; page?: number; limit?: number }) {
    const page = query?.page ?? 1; const limit = query?.limit ?? 20;
    const where: Prisma.BlogPostWhereInput = { published: true, ...(query?.q ? { title: { contains: query.q, mode: 'insensitive' } } : {}), ...(query?.category ? { category: query.category } : {}) };
    const [data, total] = await this.prisma.$transaction([this.prisma.blogPost.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit, include: { tags: { include: { tag: true } } } }), this.prisma.blogPost.count({ where })]);
    return { data: data.map((post) => ({ ...post, date: post.createdAt.toISOString(), tags: post.tags.map((tag) => tag.tag.name) })), meta: pageMeta(page, limit, total) };
  }

  async getBlog(slug: string) {
    const post = await this.prisma.blogPost.update({ where: { slug }, data: { views: { increment: 1 } }, include: { tags: { include: { tag: true } } } }).catch(() => null);
    if (!post) throw new NotFoundException('Blog post not found');
    return { ...post, date: post.createdAt.toISOString(), tags: post.tags.map((tag) => tag.tag.name) };
  }

  async getHome() {
    const [products, categories, blogs, faqs, services, projects, testimonials, stats, team, achievements, coreValues, coupons] = await this.prisma.$transaction([
      this.prisma.product.findMany({ where: { archivedAt: null }, take: 100, include: productInclude, orderBy: { createdAt: 'desc' } }),
      this.prisma.category.findMany({ include: { _count: { select: { products: true } }, children: true }, orderBy: { name: 'asc' } }),
      this.prisma.blogPost.findMany({ where: { published: true }, take: 6, orderBy: { createdAt: 'desc' } }),
      this.prisma.fAQ.findMany({ where: { published: true }, take: 5, orderBy: { position: 'asc' } }),
      this.prisma.service.findMany({ include: { features: { orderBy: { position: 'asc' } } } }),
      this.prisma.project.findMany({ include: { images: { orderBy: { position: 'asc' } } }, orderBy: { year: 'desc' } }),
      this.prisma.testimonial.findMany({ where: { active: true } }),
      this.prisma.siteStat.findMany({ orderBy: { position: 'asc' } }),
      this.prisma.teamMember.findMany(),
      this.prisma.achievement.findMany({ orderBy: { position: 'asc' } }),
      this.prisma.coreValue.findMany({ orderBy: { position: 'asc' } }),
      this.prisma.coupon.findMany({ where: { active: true, archivedAt: null, validUntil: { gte: new Date() } }, orderBy: { validUntil: 'asc' } }),
    ]);
    return { products: products.map((item) => this.serializeProduct(item)), categories, blogPosts: blogs, faqs, services, projects, testimonials, stats, team, achievements, coreValues, coupons };
  }

  async createProduct(dto: CreateProductDto) {
    const brand = await this.prisma.brand.upsert({ where: { name: dto.brand }, update: {}, create: { name: dto.brand } });
    const material = await this.prisma.material.upsert({ where: { name: dto.material }, update: {}, create: { name: dto.material } });
    const category = await this.prisma.category.findUniqueOrThrow({ where: { slug: dto.category } });
    const slug = dto.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const imageList = (dto.images && dto.images.length > 0) ? dto.images : (dto.image ? [dto.image] : []);
    return this.repository.createProduct({ data: { name: dto.name, slug: `${slug}-${Date.now()}`, sku: dto.sku, description: dto.description, price: dto.price, originalPrice: dto.originalPrice, brandId: brand.id, materialId: material.id, categoryId: category.id, stockCount: dto.stockCount, inStock: dto.stockCount > 0, isFeatured: dto.isFeatured, isNew: dto.isNew, isBestSeller: dto.isBestSeller, isOnSale: dto.isOnSale, warranty: dto.warranty, deliveryTime: dto.deliveryTime, weight: dto.weight, width: dto.width, height: dto.height, depth: dto.depth, images: { create: imageList.map((url, position) => ({ url, position })) }, features: { create: (dto.features ?? []).map((value, position) => ({ value, position })) } }, include: productInclude });
  }

  serializeProduct(item: any) {
    return { ...item, price: Number(item.price), originalPrice: item.originalPrice ? Number(item.originalPrice) : undefined, rating: Number(item.rating), category: item.category.slug, subcategory: item.subcategory?.name, brand: item.brand.name, material: item.material.name, color: item.colors[0]?.color.name, colors: item.colors.map((item: any) => item.color.name), images: item.images.map((image: any) => image.url), features: item.features.map((feature: any) => feature.value), tags: item.tags.map((tag: any) => tag.tag.name), dimensions: { width: item.width, height: item.height, depth: item.depth } };
  }
}
