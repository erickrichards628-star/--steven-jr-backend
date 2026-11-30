import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse();
    const request = host.switchToHttp().getRequest<Request & { id?: string }>();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errors: unknown[] = [];

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') message = body;
      else if (body && typeof body === 'object') {
        const payload = body as { message?: string | string[]; errors?: unknown[] };
        message = Array.isArray(payload.message) ? 'Validation failed' : payload.message ?? message;
        errors = payload.errors ?? (Array.isArray(payload.message) ? payload.message : []);
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2025') {
        status = HttpStatus.NOT_FOUND;
        message = 'Resource not found';
      } else if (exception.code === 'P2028') {
        status = HttpStatus.SERVICE_UNAVAILABLE;
        message = 'Database operation timed out. Please try again.';
      } else if (exception.code === 'P2002') {
        status = HttpStatus.CONFLICT;
        message = 'A record with this unique identifier already exists';
      } else {
        status = HttpStatus.CONFLICT;
        message = 'Database constraint failed';
      }
    } else if (exception instanceof Error && exception.message.includes('Transaction API error')) {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      message = 'Database transaction timed out. Please try again.';
    }

    this.logger.error(`${request.method} ${request.url} ${status} - ${message}: ${JSON.stringify(errors)}`, exception instanceof Error ? exception.stack : undefined);
    response.status(status).json({ success: false, message, errors, meta: { requestId: request.id } });
  }
}
