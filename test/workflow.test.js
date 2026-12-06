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
test('reloj de GitHub de respaldo: días de semana de 6:00 a 17:55 de Bogotá (11 a 22 UTC)', () =>
  assert.match(wf, /- cron: '2-57\/5 11-22 \* \* 1-5'/));
test('fuera de día hábil no instala ni revisa la DIAN', () => {
  const dia = paso(/id: dia\n/);
  assert.ok(dia > paso(/uses: actions\/checkout/) && dia < paso(/uses: actions\/setup-node/), 'decide antes de instalar Node y dependencias');
  assert.match(pasos[dia], /if: env\.MODO == 'normal'/, 'una prueba o un latido a mano corren cualquier día');
  assert.match(pasos[dia], /run: node src\/habil\.js/);
  for (const re of [/uses: actions\/setup-node/, /run: npm ci/, /playwright install/, /name: Revisar la DIAN/, /name: Guardar estado/]) {
    assert.match(pasos[paso(re)], /if: .*steps\.dia\.outputs\.habil != 'false'/, `${re} se salta en días no hábiles`);
  }
});
test('el vigilante recibe aviso también en festivos', () =>
  assert.match(pasos[paso(/PING_URL/)], /\n\s+if: env\.MODO != 'prueba'\n/));
