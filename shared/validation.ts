import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
export function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success)
    throw new BadRequestException(
      result.error.issues.map((v) => v.path.join('.') + ': ' + v.message),
    );
  return result.data;
}
export const idSchema = z.uuid();
export const positiveMoney = z.number().int().min(1).max(10_000_000);
export const description = z.string().trim().min(1).max(2000);
