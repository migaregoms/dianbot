import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsearColas, categoriaDePeticion } from '../src/dian.js';

const fixture = (n) => JSON.parse(readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8'));
const resp = (d) => JSON.stringify({ d: JSON.stringify(d) });

test('Aduanas: un trámite, sin el espacio inicial', () => assert.deepEqual(
  parsearColas(fixture('colas-aduanas.json').respuesta),
  { ok: true, tramites: [{ id: '795', nombre: 'Orientación general aduanera.' }] }));
test('Devoluciones vacía: ok y sin trámites', () => assert.deepEqual(
  parsearColas(fixture('colas-devoluciones-vacia.json').respuesta), { ok: true, tramites: [] }));
test('código de categoría de la petición', () => {
  assert.equal(categoriaDePeticion(fixture('colas-aduanas.json').peticion), '8');
  assert.equal(categoriaDePeticion(fixture('colas-devoluciones-vacia.json').peticion), '13');
  assert.equal(categoriaDePeticion('{}'), null);
});
test('lo que no se entiende es falla, nunca lista vacía', () => {
  for (const r of [
    '', '<html>error</html>',
    resp({ DetalleAdicional: 'manejadorOtraCosa', Encontrado: false }),
    resp({ DetalleAdicional: 'manejadorEncontroColas', Encontrado: false }),
    resp({ DetalleAdicional: 'manejadorEncontroColas', Encontrado: true, ObjetosEncontrados: [] }),
    resp({ DetalleAdicional: 'manejadorEncontroColas', Encontrado: true, ObjetosEncontrados: [[]] }),
    resp({ DetalleAdicional: 'manejadorEncontroColas', Encontrado: true, ObjetosEncontrados: [[{ IdEspecialidad: 1 }]] }),
    resp({ DetalleAdicional: 'manejadorEncontroColas', Encontrado: true, ObjetosEncontrados: [[{ Nombre: 'x' }]] }),
  ]) {
    const x = parsearColas(r);
    assert.equal(x.ok, false, r);
    assert.equal(typeof x.error, 'string');
  }
});
