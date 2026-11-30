import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { OrderStatus, RoleCode } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { successResponse } from '../../common/interfaces/api-response.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthUser } from '../auth/interfaces/jwt-payload.interface';
import { CatalogService } from '../catalog/catalog.service';
import { CreateProductDto } from '../catalog/dto/create-product.dto';
import { AdminService } from './admin.service';
import { CreateBlogPostDto, CreateCampaignDto, CreateEmployeeDto, CreateEventDto, CreatePromotionDto, CreateTaskDto, UpdateOrderStatusDto } from './dto/admin.dto';

@ApiTags('Administration')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleCode.ADMIN, RoleCode.STAFF)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService, private readonly catalog: CatalogService) {}
  @Get('dashboard') async dashboard() { return successResponse('Dashboard fetched successfully', await this.admin.dashboard()); }
  @Get('analytics') async analytics() { return successResponse('Analytics fetched successfully', await this.admin.monthlyMetrics()); }
  @Get('sales') async sales() { return successResponse('Sales report fetched successfully', await this.admin.sales()); }
  @Get('reports') async reports() { return successResponse('Reports fetched successfully', { sales: await this.admin.sales(), monthly: await this.admin.monthlyMetrics() }); }
  @Get('products') async products(@Query('q') q?: string, @Query('page') page = 1, @Query('limit') limit = 20) { const result = await this.admin.listProducts(q, Number(page), Number(limit)); return successResponse('Products fetched successfully', result.data, result.meta); }
  @Post('products') async createProduct(@Body() dto: CreateProductDto) { return successResponse('Product created successfully', await this.admin.createProduct(dto)); }
  @Patch('products/:id') async updateProduct(@Param('id') id: string, @Body() dto: Partial<CreateProductDto>) { return successResponse('Product updated successfully', await this.admin.updateProduct(id, dto)); }
  @Delete('products/:id') async deleteProduct(@Param('id') id: string) { await this.admin.deleteProduct(id); return successResponse('Product archived successfully'); }
  @Get('inventory') async inventory() { return successResponse('Inventory fetched successfully', await this.admin.inventory()); }
  @Post('inventory/:id/restock') async restock(@Param('id') id: string, @Body('quantity') quantity: number) { return successResponse('Inventory restocked successfully', await this.admin.restock(id, Number(quantity))); }
  @Get('orders') async orders(@Query('q') q?: string, @Query('status') status?: OrderStatus, @Query('page') page = 1, @Query('limit') limit = 20) { const result = await this.admin.orders(q, status, Number(page), Number(limit)); return successResponse('Orders fetched successfully', result.data, result.meta); }
  @Get('orders/:id') async order(@Param('id') id: string) { return successResponse('Order fetched successfully', await this.admin.order(id)); }
  @Patch('orders/:id/status') async updateOrder(@Param('id') id: string, @Body() dto: UpdateOrderStatusDto) { return successResponse('Order status updated successfully', await this.admin.updateOrder(id, dto)); }
  @Get('customers') async customers(@Query('q') q?: string, @Query('page') page = 1, @Query('limit') limit = 20) { const result = await this.admin.customers(q, Number(page), Number(limit)); return successResponse('Customers fetched successfully', result.data, result.meta); }
  @Get('reviews') async reviews(@Query('status') status?: string) { return successResponse('Reviews fetched successfully', await this.admin.reviews(status)); }
  @Patch('reviews/:id/moderate') async moderate(@Param('id') id: string, @Body('status') status: 'APPROVED' | 'REJECTED') { return successResponse('Review moderated successfully', await this.admin.moderateReview(id, status)); }
  @Get('promotions') async promotions() { return successResponse('Promotions fetched successfully', await this.admin.promotions()); }
  @Post('promotions') async createPromotion(@Body() dto: CreatePromotionDto) { return successResponse('Promotion created successfully', await this.admin.createPromotion(dto)); }
  @Patch('promotions/:id') async updatePromotion(@Param('id') id: string, @Body() dto: Partial<CreatePromotionDto>) { return successResponse('Promotion updated successfully', await this.admin.updatePromotion(id, dto)); }
  @Delete('promotions/:id') async deletePromotion(@Param('id') id: string) { await this.admin.deletePromotion(id); return successResponse('Promotion archived successfully'); }
  @Get('blogs') async blogs() { return successResponse('Blog posts fetched successfully', await this.admin.blogs()); }
  @Post('blogs') async createBlog(@Body() dto: CreateBlogPostDto) { return successResponse('Blog post created successfully', await this.admin.createBlog(dto)); }
  @Patch('blogs/:id') async updateBlog(@Param('id') id: string, @Body() dto: Partial<CreateBlogPostDto>) { return successResponse('Blog post updated successfully', await this.admin.updateBlog(id, dto)); }
  @Delete('blogs/:id') async deleteBlog(@Param('id') id: string) { await this.admin.deleteBlog(id); return successResponse('Blog post deleted successfully'); }
  @Get('employees') async employees() { return successResponse('Employees fetched successfully', await this.admin.employees()); }
  @Post('employees') async createEmployee(@Body() dto: CreateEmployeeDto) { return successResponse('Employee created successfully', await this.admin.createEmployee(dto)); }
  @Patch('employees/:id') async updateEmployee(@Param('id') id: string, @Body() dto: Partial<CreateEmployeeDto>) { return successResponse('Employee updated successfully', await this.admin.updateEmployee(id, dto)); }
  @Delete('employees/:id') async deleteEmployee(@Param('id') id: string) { await this.admin.deleteEmployee(id); return successResponse('Employee deleted successfully'); }
  @Get('campaigns') async campaigns() { return successResponse('Campaigns fetched successfully', await this.admin.campaigns()); }
  @Post('campaigns') async createCampaign(@Body() dto: CreateCampaignDto) { return successResponse('Campaign created successfully', await this.admin.createCampaign(dto)); }
  @Patch('campaigns/:id') async updateCampaign(@Param('id') id: string, @Body() dto: Partial<CreateCampaignDto>) { return successResponse('Campaign updated successfully', await this.admin.updateCampaign(id, dto)); }
  @Delete('campaigns/:id') async deleteCampaign(@Param('id') id: string) { await this.admin.deleteCampaign(id); return successResponse('Campaign deleted successfully'); }
  @Get('tasks') async tasks() { return successResponse('Tasks fetched successfully', await this.admin.tasks()); }
  @Post('tasks') async createTask(@Body() dto: CreateTaskDto) { return successResponse('Task created successfully', await this.admin.createTask(dto)); }
  @Patch('tasks/:id') async updateTask(@Param('id') id: string, @Body() dto: { done?: boolean; title?: string; priority?: any; dueAt?: string; assignee?: string }) { return successResponse('Task updated successfully', await this.admin.updateTask(id, dto)); }
  @Delete('tasks/:id') async deleteTask(@Param('id') id: string) { await this.admin.deleteTask(id); return successResponse('Task deleted successfully'); }
  @Get('calendar/events') async events(@Query('from') from?: string, @Query('to') to?: string) { return successResponse('Calendar events fetched successfully', await this.admin.events(from, to)); }
  @Post('calendar/events') async createEvent(@Body() dto: CreateEventDto) { return successResponse('Calendar event created successfully', await this.admin.createEvent(dto)); }
  @Patch('calendar/events/:id') async updateEvent(@Param('id') id: string, @Body() dto: Partial<CreateEventDto>) { return successResponse('Calendar event updated successfully', await this.admin.updateEvent(id, dto)); }
  @Delete('calendar/events/:id') async deleteEvent(@Param('id') id: string) { await this.admin.deleteEvent(id); return successResponse('Calendar event deleted successfully'); }
  @Get('activity') async activity() { return successResponse('Activity fetched successfully', await this.admin.activity()); }
  @Get('notifications') async notifications() { return successResponse('Notifications fetched successfully', await this.admin.adminNotifications()); }
  @Post('notifications/read-all') async readNotifications() { await this.admin.markAdminNotifications(); return successResponse('Notifications marked as read'); }
  @Get('settings') async settings() { return successResponse('Settings fetched successfully', await this.admin.settings()); }
  @Patch('settings') async updateSettings(@Body() data: Record<string, unknown>) { return successResponse('Settings updated successfully', await this.admin.updateSettings(data)); }
}
