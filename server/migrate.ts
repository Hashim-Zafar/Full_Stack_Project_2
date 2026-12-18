import 'dotenv/config';
import { migrateDatabase } from '../shared/db/database';

async function main() {
  const url = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
  if (!url || new URL(url).port === '6543') {
    console.error('Set DIRECT_DATABASE_URL to a direct or session connection on port 5432.');
    process.exitCode = 1;
    return;
  }
  await migrateDatabase(url);
  console.log('SkillHarbor migrations applied.');
}

main().catch(error => {
  console.error('Migration failed:', error.cause?.code || error.code || error.name);
  process.exitCode = 1;
});
