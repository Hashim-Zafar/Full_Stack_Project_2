import { Controller, Get } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { type Database, InjectDb, demoEnabled } from '../shared/db/database';

/** Liveness + readiness: confirms the API is up AND the database answers. */
@Controller('health')
export class HealthController {
  constructor(@InjectDb() private readonly db: Database) {}

  @Get()
  async health() {
    const started = performance.now();
    await this.db.execute(sql`select 1`);
    return {
      status: 'ok',
      service: 'velora-api',
      database: { mode: demoEnabled() ? 'embedded-demo' : 'postgres', latencyMs: Math.round(performance.now() - started) },
      integrations: {
        googleAuth: Boolean(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL),
        email: process.env.RESEND_API_KEY ? 'resend' : 'console',
        assistant: process.env.ANTHROPIC_API_KEY ? 'claude' : 'offline',
      },
    };
  }
}
