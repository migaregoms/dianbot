import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

// El repo es público: ni los archivos ni su historial llevan correos personales, rutas de este equipo ni configuración del trabajo.
const PROHIBIDO = /@(gmail|hotmail|outlook|yahoo)\.com|\/Users\/|\.devbar/i;

test('historial publicable: sin datos personales', (t) => {
  const r = spawnSync('git', ['log', '-p', 'HEAD', '--', '.', ':(exclude)test/publico.test.js'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) return t.skip('sin historial de git');
  assert.deepEqual(r.stdout.split('\n').filter((l) => PROHIBIDO.test(l)), []);
});
