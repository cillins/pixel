import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Request } from 'express';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ResponseEnvelope<T> {
  code: string;
  message: string;
  data: T | null;
  meta: {
    request_id: string;
    timestamp: string;
    api_version: string;
    page: number | null;
    page_size: number | null;
    total: number | null;
    total_pages: number | null;
  };
}

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ResponseEnvelope<T>> {
  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<ResponseEnvelope<T>> {
    const req = context.switchToHttp().getRequest<Request>();
    const requestId =
      (req.headers['x-request-id'] as string | undefined) ?? randomUUID();
    const timestamp = new Date().toISOString();

    return next.handle().pipe(
      map((data: T | ResponseEnvelope<T>) => {
        // Allow controllers to opt out by returning an already-enveloped response
        if (
          data &&
          typeof data === 'object' &&
          'code' in data &&
          'message' in data &&
          'meta' in data
        ) {
          return data as ResponseEnvelope<T>;
        }

        return {
          code: '0000',
          message: 'success',
          data: (data ?? null) as T | null,
          meta: {
            request_id: requestId,
            timestamp,
            api_version: 'v1',
            page: null,
            page_size: null,
            total: null,
            total_pages: null,
          },
        };
      }),
    );
  }
}
