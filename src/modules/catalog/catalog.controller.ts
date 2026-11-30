import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { successResponse } from '../../common/interfaces/api-response.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthUser } from '../auth/interfaces/jwt-payload.interface';
import { CatalogService } from './catalog.service';
import { CreateReviewDto } from './dto/review.dto';
import { ProductQueryDto } from './dto/product-query.dto';

@ApiTags('Catalog')
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('products') async products(@Query() query: ProductQueryDto) { const result = await this.catalog.listProducts(query); return successResponse('Products fetched successfully', result.data, result.meta); }
  @Get('products/:slug') async product(@Param('slug') slug: string) { return successResponse('Product fetched successfully', await this.catalog.getProduct(slug)); }
  @Get('products/:id/reviews') async reviews(@Param('id') id: string) { return successResponse('Reviews fetched successfully', await this.catalog.listReviews(id)); }
  @Post('products/:id/reviews') @ApiBearerAuth() @UseGuards(JwtAuthGuard) async review(@Param('id') id: string, @CurrentUser() user: AuthUser, @Body() dto: CreateReviewDto) { return successResponse('Review submitted for moderation', await this.catalog.createReview(id, user.sub, dto)); }

  @Get('categories') async categories() { return successResponse('Categories fetched successfully', await this.catalog.listCategories()); }
  @Get('categories/:slug') async category(@Param('slug') slug: string) { return successResponse('Category fetched successfully', await this.catalog.getCategory(slug)); }
  @Get('blog/posts') async blogs(@Query('q') q?: string, @Query('category') category?: string) { const result = await this.catalog.listBlogs({ q, category }); return successResponse('Blog posts fetched successfully', result.data, result.meta); }
  @Get('blog/posts/:slug') async blog(@Param('slug') slug: string) { return successResponse('Blog post fetched successfully', await this.catalog.getBlog(slug)); }
  @Get('home') async home() { return successResponse('Home content fetched successfully', await this.catalog.getHome()); }
  @Get('faqs') async faqs() { return successResponse('FAQs fetched successfully', await this.catalog.faqs()); }
  @Get('services') async services() { return successResponse('Services fetched successfully', await this.catalog.services()); }
  @Get('projects') async projects() { return successResponse('Projects fetched successfully', await this.catalog.projects()); }
  @Get('store/info') async storeInfo() { return successResponse('Store information fetched successfully', await this.catalog.storeInfo()); }
}
