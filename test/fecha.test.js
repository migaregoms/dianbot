import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsearFechas } from '../src/fecha.js';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/paso2-aduanas.json', import.meta.url), 'utf8'));
const conFechas = (fechas) => JSON.stringify({ d: JSON.stringify({ DetalleAdicional: 'manejadorEncontroFechas', Encontrado: true, ObjetosEncontrados: [fechas, {}, {}] }) });

// El fixture trae 2026-12-01, 07, 14, 21 y 28 (medianoche UTC = día del calendario, spec 11c).
test('fixture de Aduanas: las 3 fechas más cercanas', () =>
  assert.equal(parsearFechas(fixture.respuesta), 'martes 1 de diciembre, lunes 7 de diciembre, lunes 14 de diciembre'));
test('ordena y quita repetidas', () => assert.equal(
  parsearFechas(conFechas(['2026-12-07T00:00:00Z', '2026-12-01T00:00:00Z', '2026-12-07T00:00:00Z'])),
  'martes 1 de diciembre, lunes 7 de diciembre'));
test('sin fechas o respuesta rara: null', () => {
  assert.equal(parsearFechas(''), null);
  assert.equal(parsearFechas('{"d":"no json"}'), null);
  assert.equal(parsearFechas(conFechas([])), null);
  assert.equal(parsearFechas(conFechas(['mañana'])), null);
  assert.equal(parsearFechas(JSON.stringify({ d: JSON.stringify({ DetalleAdicional: 'manejadorNoEncontroFechas', Encontrado: false, ObjetosEncontrados: null }) })), null);
});
