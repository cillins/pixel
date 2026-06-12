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
export class ResponseInterceptor<T>
  implements NestInterceptor<T, ResponseEnvelope<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ResponseEnvelope<T>> {
    const req = context.switchToHttp().getRequest<Request>();
    const requestId =
      (req.headers['x-request-id'] as string | undefined) ?? randomUUID();
    const timestamp = new Date().toISOString();

    return next.handle().pipe(
      map((raw: unknown) => {
        const baseMeta = {
          request_id: requestId,
          timestamp,
          api_version: 'v1',
          page: null as number | null,
          page_size: null as number | null,
          total: null as number | null,
          total_pages: null as number | null,
        };

        // 1) Fully enveloped — controller already returned the final shape.
        if (this.isFullEnvelope(raw)) {
          return raw as ResponseEnvelope<T>;
        }

        // 2) Partial envelope: list endpoints return { data: items, meta: {page,...} }.
        //    Lift the data out and merge pagination meta into the envelope meta.
        if (this.isPartialEnvelope(raw)) {
          const partial = raw as {
            data: T;
            meta?: Record<string, unknown>;
          };
          return {
            code: '0000',
            message: 'success',
            data: (partial.data ?? null) as T | null,
            meta: { ...baseMeta, ...(partial.meta ?? {}) },
          };
        }

        // 3) Bare payload — wrap as `data`.
        return {
          code: '0000',
          message: 'success',
          data: (raw ?? null) as T | null,
          meta: baseMeta,
        };
      }),
    );
  }

  private isFullEnvelope(d: unknown): boolean {
    return (
      d !== null &&
      typeof d === 'object' &&
      'code' in d &&
      'message' in d &&
      'meta' in d
    );
  }

  private isPartialEnvelope(d: unknown): boolean {
    return (
      d !== null &&
      typeof d === 'object' &&
      'data' in d &&
      !('code' in d) &&
      !('message' in d)
    );
  }
}
