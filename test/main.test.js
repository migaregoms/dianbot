import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
test('habil.js: deja habil=true|false en GITHUB_OUTPUT sin necesitar dependencias', () => {
  const salida = join(mkdtempSync(join(tmpdir(), 'dianbot-')), 'out');
  const r = spawnSync(process.execPath, ['src/habil.js'], { env: { PATH: process.env.PATH, GITHUB_OUTPUT: salida }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(readFileSync(salida, 'utf8'), /^habil=(true|false)\n$/);   // la regla la prueban calendario y ejecutar
});
