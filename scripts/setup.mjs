import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
if (existsSync('/workspace/.env')) {
  console.log('Keeping existing .env');
} else {
  let config = readFileSync('/workspace/.env.example', 'utf8');
  config = config.replace('DB_PASS=\n', `DB_PASS=${randomBytes(24).toString('hex')}\n`)
    .replace('JWT_SECRET=\n', `JWT_SECRET=${randomBytes(48).toString('hex')}\n`);
  writeFileSync('/workspace/.env', config, { mode: 0o600 });
  console.log('Created local .env with generated secrets');
}
