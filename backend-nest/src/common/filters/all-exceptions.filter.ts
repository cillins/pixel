import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Request, Response } from 'express';

interface ErrorBody {
  code: string;
  message: string;
  details?: Record<string, unknown> | null;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    const requestId =
      (req.headers['x-request-id'] as string | undefined) ?? randomUUID();
    const timestamp = new Date().toISOString();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: ErrorBody = {
      code: '5000',
      message: 'Internal server error',
      details: null,
    };

    if (exception instanceof HttpException || this.looksLikeHttpException(exception)) {
      const httpEx = exception as HttpException;
      status = httpEx.getStatus();
      const response = httpEx.getResponse();
      if (typeof response === 'string') {
        body = { code: this.statusToCode(status), message: response, details: null };
      } else if (typeof response === 'object' && response !== null) {
        const r = response as Record<string, unknown>;
        body = {
          code: (r.code as string) ?? this.statusToCode(status),
          message: (r.message as string) ?? httpEx.message,
          details: (r.details as Record<string, unknown>) ?? null,
        };
      }
      // Surface Zod issues at debug level — these are client errors, not
      // server errors, so they shouldn't pollute error-rate metrics.
      // The getZodError() call can itself throw on nestjs-zod 5.4.0 when
      // the exception wasn't created by ZodValidationPipe.createZodDto;
      // swallow that so we still emit the proper 4400 response.
      const getZodError = (exception as { getZodError?: () => unknown })
        .getZodError;
      if (typeof getZodError === 'function') {
        try {
          const zErr = getZodError();
          if (zErr) {
            this.logger.debug(
              `Zod validation failed: ${JSON.stringify(zErr, null, 2)}`,
            );
          }
        } catch {
          // ignore — the exception is not a true Zod error
        }
      } else if (status >= 500) {
        this.logger.error(
          `HttpException status=${status} body=${JSON.stringify(body)} raw=${JSON.stringify(response)}`,
        );
      }
    } else if (exception instanceof Error) {
      this.logger.error(exception.message, exception.stack);
      body = {
        code: '5000',
        message: 'Internal server error',
        details: { error: exception.message },
      };
    }

    res.status(status).json({
      code: body.code,
      message: body.message,
      data: null,
      meta: {
        request_id: requestId,
        timestamp,
        api_version: 'v1',
      },
      ...(body.details ? { details: body.details } : {}),
    });
  }

  private statusToCode(status: number): string {
    // Mirror the Python `ErrorCode` 4-digit scheme: 4xxx client, 5xxx server
    if (status >= 400 && status < 500) return `4${status}`;
    if (status >= 500) return `5${status}`;
    return '0000';
  }

  /**
   * Duck-type check for HttpException. pnpm hoists @nestjs/common twice
   * (once with class-transformer for backend-nest, once bare for nestjs-zod),
   * so instanceof fails across the two copies even though the constructor
   * name and surface are identical.
   */
  private looksLikeHttpException(e: unknown): boolean {
    return (
      typeof e === 'object' &&
      e !== null &&
      typeof (e as { getStatus?: unknown }).getStatus === 'function' &&
      typeof (e as { getResponse?: unknown }).getResponse === 'function'
    );
  }
}
