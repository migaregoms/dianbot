import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const wf = readFileSync(new URL('../.github/workflows/vigilar.yml', import.meta.url), 'utf8');

// Una corrida que esperó en la cola de `concurrency` debe leer el estado que dejó la anterior,
// no el commit que existía cuando GitHub la creó (eso repetiría correos y chocaría al hacer push).
test('checkout trae la punta de la rama, no el commit del disparo', () =>
  assert.match(wf, /uses: actions\/checkout@v7\n\s+with:\n\s+ref: \$\{\{ github\.ref \}\}/));

// Aviso de "el bot se detuvo": cada revisión real avisa a un vigilante externo (p. ej. healthchecks.io); si deja de avisar, el vigilante manda correo.
const pasos = wf.split(/\n      - /);
const paso = (re) => pasos.findIndex((p) => re.test(p));
test('aviso al vigilante externo tras cada revisión real', () => {
  const i = paso(/PING_URL/);
  assert.ok(i > paso(/name: Revisar la DIAN/), 'va después de revisar la DIAN');
  const p = pasos[i];
  assert.match(p, /PING_URL: \$\{\{ secrets\.PING_URL \}\}/);
  assert.match(p, /if: .*env\.MODO != 'prueba'/, 'una prueba a mano no tapa un reloj detenido');
  assert.match(p, /\[ -z "\$PING_URL" \] && exit 0/, 'sin el secreto no hace nada');
  assert.match(p, /curl [^\n]*-m \d+[^\n]*"\$PING_URL" \|\|/, 'con límite de tiempo y sin volver roja la corrida');
});

// cron-job.org lanza el workflow cada 5 min (el reloj de GitHub casi no corre): si la petición llega sin modo, no debe mandar un [PRUEBA] cada 5 min.
test('workflow_dispatch sin modo corre normal', () =>
  assert.match(wf, /modo:\n(?:\s+\w+:.*\n)*?\s+default: normal\n/));
