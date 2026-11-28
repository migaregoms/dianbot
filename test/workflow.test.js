import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const wf = readFileSync(new URL('../.github/workflows/vigilar.yml', import.meta.url), 'utf8');

// Una corrida que esperó en la cola de `concurrency` debe leer el estado que dejó la anterior,
// no el commit que existía cuando GitHub la creó (eso repetiría correos y chocaría al hacer push).
test('checkout trae la punta de la rama, no el commit del disparo', () =>
  assert.match(wf, /uses: actions\/checkout@v7\n\s+with:\n\s+ref: \$\{\{ github\.ref \}\}/));
