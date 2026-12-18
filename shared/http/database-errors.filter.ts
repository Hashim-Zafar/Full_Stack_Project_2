import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';

type PgError = { code?: string; constraint_name?: string; constraint?: string; cause?: PgError };

/** PostgreSQL error codes we translate into meaningful HTTP responses. */
const PG_ERRORS: Record<string, { status: number; message: string }> = {
  '23505': { status: HttpStatus.CONFLICT, message: 'This record already exists.' },
  '23P01': { status: HttpStatus.CONFLICT, message: 'That time was just taken by another booking. Please pick another slot.' },
  '23503': { status: HttpStatus.CONFLICT, message: 'A related record is missing or still in use.' },
  '23514': { status: HttpStatus.BAD_REQUEST, message: 'The data breaks a validation rule.' },
  '40001': { status: HttpStatus.CONFLICT, message: 'Another change happened at the same time. Please retry.' },
};

function postgresError(error: unknown): PgError | undefined {
  let current = error as PgError | undefined;
  for (let depth = 0; current && depth < 4; depth++) {
    if (current.code && PG_ERRORS[current.code]) return current;
    current = current.cause;
  }
  return undefined;
}

/**
 * Global exception filter.
 * - HttpExceptions pass through unchanged.
 * - Database constraint violations become 4xx responses instead of 500s, so
 *   the database constraints act as the final safety net of the business rules.
 * - Anything else is logged with the request id and returned as a generic 500.
 */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('API');

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request & { id?: string }>();

    if (exception instanceof HttpException) {
      const body = exception.getResponse();
      response.status(exception.getStatus()).json(typeof body === 'string' ? { statusCode: exception.getStatus(), message: body } : body);
      return;
    }

    const pg = postgresError(exception);
    if (pg?.code) {
      const mapped = PG_ERRORS[pg.code];
      response.status(mapped.status).json({
        statusCode: mapped.status,
        message: mapped.message,
        constraint: pg.constraint_name ?? pg.constraint,
      });
      return;
    }

    this.logger.error(`[${request.id ?? '-'}] ${request.method} ${request.url}`, exception instanceof Error ? exception.stack : exception);
    response.status(500).json({ statusCode: 500, message: 'Unexpected server error.', requestId: request.id });
  }
}
