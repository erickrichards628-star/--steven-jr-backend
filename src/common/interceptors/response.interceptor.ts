import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { ApiResponse } from '../interfaces/api-response.interface';

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ApiResponse<T> | T> {
  intercept(_context: ExecutionContext, next: CallHandler<T>): Observable<ApiResponse<T> | T> {
    const request = _context.switchToHttp().getRequest<{ url?: string }>();
    const passthrough = request.url?.includes('/payments/mpesa/callback');
    return next.handle().pipe(
      map((value) => {
        if (passthrough) return value;
        if (value && typeof value === 'object' && 'success' in value) return value;
        return { success: true, message: 'Request completed successfully', data: value };
      }),
    );
  }
}
