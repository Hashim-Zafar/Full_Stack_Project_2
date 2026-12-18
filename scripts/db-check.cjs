require('dotenv/config');
require('ts-node').register({ project: 'tsconfig.server.json', transpileOnly: true });
const { databaseTls } = require('../shared/db/tls.ts');
const postgres = require('postgres');
const expected = ['users', 'salons', 'bookings', 'mail', 'reviews', 'favorites'];
async function check(label, url) {
  if (!url) {
    console.error(label + ': connection string missing.');
    return false;
  }
  let client;
  try {
    client = postgres(url, { prepare: false, max: 1, connect_timeout: 8, ...databaseTls(url) });
    const schema =
      await client`select table_name from information_schema.tables where table_schema = 'bloom' and table_type = 'BASE TABLE'`;
    const missing = expected.filter((name) => !schema.some((row) => row.table_name === name));
    console.log(
      label +
        ': connected. ' +
        (missing.length
          ? 'Bloom migration needed (' + missing.length + ' tables not yet present).'
          : 'All six Bloom tables are present.'),
    );
    return true;
  } catch (error) {
    // Do not print the connection URL, password or driver details.
    console.error(
      label + ': connection failed (' + (error.code || error.name || 'unknown error') + ').',
    );
    if (
      [
        'SELF_SIGNED_CERT_IN_CHAIN',
        'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
        'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
      ].includes(error.code)
    ) {
      console.error(
        'Download the Supabase server root certificate from Database Settings and save it as prod-supabase.cer beside package.json.',
      );
    }
    return false;
  } finally {
    if (client) await client.end({ timeout: 2 });
  }
}
(async () => {
  const runtime = await check('Runtime', process.env.DATABASE_URL);
  const migration = await check(
    'Migration',
    process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL,
  );
  if (!runtime || !migration) process.exitCode = 1;
})();
