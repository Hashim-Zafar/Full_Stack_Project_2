// Ignore hosted credentials for this process without modifying the local .env.
const { spawn } = require('node:child_process');
const runner = spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'dev'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: {
    ...process.env,
    DATABASE_URL: '',
    DIRECT_DATABASE_URL: '',
    DEMO_MODE: 'true',
    DEMO_DB_PATH: 'memory://',
    NEXT_PUBLIC_DEMO_MODE: 'true',
    PORT: '3001',
    NEXT_PUBLIC_API_URL: 'http://127.0.0.1:3001/api',
    CORS_ORIGINS: 'http://localhost:3000,http://127.0.0.1:3000',
    RESEND_API_KEY: '',
    ANTHROPIC_API_KEY: '',
  },
});
runner.on('exit', (code) => (process.exitCode = code ?? 1));
