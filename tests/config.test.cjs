const test = require('node:test');
const assert = require('node:assert/strict');
const { publicSupabaseConfig, allowedOrigins } = require('../dist/api/shared/config/environment.js');
test('public aliases forwarded, secret keys rejected', () => {
  assert.deepEqual(publicSupabaseConfig({SUPABASE_URL:'https://example.supabase.co',SUPABASE_ANON_KEY:'sb_publishable_example'}), {url:'https://example.supabase.co',key:'sb_publishable_example'});
  assert.equal(publicSupabaseConfig({SUPABASE_ANON_KEY:'sb_secret_example'}).key,'');
  const jwt = role => 'header.' + Buffer.from(JSON.stringify({role})).toString('base64url') + '.signature';
  assert.equal(publicSupabaseConfig({SUPABASE_ANON_KEY:jwt('service_role')}).key,'');
  assert.equal(publicSupabaseConfig({SUPABASE_ANON_KEY:jwt('anon')}).key,jwt('anon'));
});
test('CORS accepts comma-separated origins only', () => {
  assert.deepEqual(allowedOrigins({CORS_ORIGINS:'http://localhost:3000, https://example.com, http://localhost:3000'}), ['http://localhost:3000','https://example.com']);
  assert.throws(()=>allowedOrigins({CORS_ORIGINS:'https://example.com/private'}));
  assert.throws(()=>allowedOrigins({CORS_ORIGINS:'*'}));
});
test('Haiku 5.5 ranking request uses low effort and no sampling parameters', () => {
  const { rankingRequest, anthropicHeaders, DEFAULT_ANTHROPIC_MODEL } = require('../dist/api/Bilal/backend/engagement/anthropic.js');
  const body = rankingRequest(DEFAULT_ANTHROPIC_MODEL, '{"candidates":[]}');
  assert.equal(body.model, 'claude-haiku-5-5');
  assert.equal(body.max_tokens, 400);
  assert.equal(body.output_config.effort,'low');
  assert.equal(body.thinking.type,'disabled');
  assert.ok(!('temperature' in body) && !('top_p' in body));
  assert.equal(anthropicHeaders('test-key','wrkspc_example')['anthropic-workspace-id'],'wrkspc_example');
});
