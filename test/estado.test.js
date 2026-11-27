import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { estadoInicial, leerEstado, guardarEstado } from '../src/estado.js';

const dir = () => mkdtempSync(join(tmpdir(), 'dianbot-'));

test('estado inicial', () => assert.deepEqual(estadoInicial(),
  { tramites_vistos: [], fallando_desde: null, alerta_falla_enviada: false, ultimo_latido: null }));
test('archivo ausente: estado inicial', () => assert.deepEqual(leerEstado(join(dir(), 'no.json')), estadoInicial()));
test('archivo dañado: estado inicial', () => {
  const r = join(dir(), 'e.json'); writeFileSync(r, 'no json{');
  assert.deepEqual(leerEstado(r), estadoInicial());
});
test('se completan los campos que faltan', () => {
  const r = join(dir(), 'e.json'); writeFileSync(r, '{"tramites_vistos":["A"]}');
  assert.deepEqual(leerEstado(r), { ...estadoInicial(), tramites_vistos: ['A'] });
});
test('guardar crea la carpeta y se puede leer de nuevo', () => {
  const r = join(dir(), 'sub', 'e.json');
  const e = { ...estadoInicial(), fallando_desde: '2026-11-26T12:00:00.000Z' };
  guardarEstado(r, e);
  assert.deepEqual(leerEstado(r), e);
  assert.ok(readFileSync(r, 'utf8').endsWith('\n'));
});
test('JSON que no es un objeto: estado inicial', () => {
  const r = join(dir(), 'e.json');
  for (const malo of ['[1]', '"texto"', 'null', '5']) {
    writeFileSync(r, malo);
    assert.deepEqual(leerEstado(r), estadoInicial(), malo);
  }
});
