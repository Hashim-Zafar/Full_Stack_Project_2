import { BadRequestException, PipeTransform } from '@nestjs/common';
import { z } from 'zod';

/**
 * Validates a request body / query / param with a Zod schema.
 *
 *   @Body(new ZodPipe(createServiceSchema)) body: CreateServiceInput
 *
 * The validated (and coerced) value replaces the raw input, so services only
 * ever receive data that already satisfies the schema.
 */
export class ZodPipe<T extends z.ZodType> implements PipeTransform<unknown, z.infer<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.infer<T> {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    throw new BadRequestException({
      message: 'Validation failed',
      issues: result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    });
  }
}

export const uuidParam = new ZodPipe(z.uuid({ message: 'Must be a valid id' }));
