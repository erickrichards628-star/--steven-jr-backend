import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AssistantMessageDto, ContactMessageDto, NewsletterDto, SupportMessageDto } from './dto/support.dto';

@Injectable()
export class SupportService {
  constructor(private readonly prisma: PrismaService) {}

  async contact(dto: ContactMessageDto) { return this.prisma.contactMessage.create({ data: dto }); }
  async newsletter(dto: NewsletterDto) { return this.prisma.newsletterSubscriber.upsert({ where: { email: dto.email.toLowerCase() }, update: { subscribed: true }, create: { email: dto.email.toLowerCase() } }); }
  async conversations(userId: string) { return this.prisma.supportConversation.findMany({ where: { userId }, include: { messages: { orderBy: { createdAt: 'asc' } } }, orderBy: { updatedAt: 'desc' } }); }
  async sendSupportMessage(userId: string, conversationId: string | undefined, dto: SupportMessageDto) {
    const conversation = conversationId ? await this.prisma.supportConversation.findFirst({ where: { id: conversationId, userId } }) : await this.prisma.supportConversation.create({ data: { userId, subject: 'Customer support' } });
    if (!conversation) throw new NotFoundException('Support conversation not found');
    const message = await this.prisma.supportMessage.create({ data: { conversationId: conversation.id, sender: 'USER', text: dto.text } });
    return { conversationId: conversation.id, message };
  }
  async assistant(userId: string | undefined, dto: AssistantMessageDto) {
    const conversation = dto.conversationId ? await this.prisma.assistantConversation.findFirst({ where: { id: dto.conversationId, ...(userId ? { userId } : {}) } }) : await this.prisma.assistantConversation.create({ data: { userId } });
    if (!conversation) throw new NotFoundException('Assistant conversation not found');
    await this.prisma.assistantMessage.create({ data: { conversationId: conversation.id, role: 'user', content: dto.content } });
    const lower = dto.content.toLowerCase();
    const products = await this.prisma.product.findMany({ where: { OR: [{ name: { contains: dto.content, mode: 'insensitive' } }, ...(lower.includes('sofa') ? [{ category: { slug: 'living-room' } }] : []), ...(lower.includes('bed') ? [{ category: { slug: 'bedroom' } }] : [])] }, take: 3, select: { name: true, price: true, slug: true } });
    const response = products.length ? `I found ${products.map((product) => `${product.name} (KSh ${Number(product.price).toLocaleString()})`).join(', ')}. You can view these products in the catalog.` : 'I can help you find furniture, compare products, and answer questions about delivery, returns, and warranty. Tell me which room or budget you have in mind.';
    const message = await this.prisma.assistantMessage.create({ data: { conversationId: conversation.id, role: 'assistant', content: response } });
    return { conversationId: conversation.id, message };
  }
}
