import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { revisarDian } from '../src/dian.js';

// Sin secretos del entorno real: solo PATH.
const correr = (args, env = {}) => spawnSync(process.execPath, ['src/main.js', ...args],
  { env: { PATH: process.env.PATH, ...env }, encoding: 'utf8', timeout: 20_000 });

test('modo inválido o ausente: código 2', () => {
  assert.equal(correr(['--modo', 'turbo']).status, 2);
  assert.equal(correr([]).status, 2);
});
test('sin secretos: código 1 con los nombres, antes de visitar la DIAN', () => {
  const r = correr(['--modo', 'normal'], { DIAN_URL: 'https://dian.invalid/', ESTADO_PATH: '/tmp/dianbot-no-usar.json' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /GMAIL_USER/);
  assert.doesNotMatch(r.stdout + r.stderr, /reintento/);
});
test('revisarDian no lanza: navegador desconocido es falla', async () => {
  const r = await revisarDian('normal', { navegador: 'netscape' });
  assert.equal(r.ok, false); assert.match(r.error, /netscape/);
});
