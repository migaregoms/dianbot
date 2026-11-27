import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clasificar } from '../src/clasificar.js';

const T = (nombre) => ({ id: '1', nombre });
const esPrincipal = (n) => assert.deepEqual(clasificar([T(n)], 'normal').principales.map((t) => t.nombre), [n]);
const esRespaldo = (n) => assert.deepEqual(clasificar([T(n)], 'normal').respaldo.map((t) => t.nombre), [n]);

test('principal: eléctricos o híbridos de Bogotá', () => {
  esPrincipal('Solicitud de devolución y/o compensación de vehículos eléctricos o híbridos - Bogotá.');
  esPrincipal('SOLICITUD DE DEVOLUCION Y/O COMPENSACION DE VEHICULOS ELECTRICOS O HIBRIDOS BOGOTA D.C.');
});
test('principal: sin ciudad en el nombre', () => esPrincipal('Solicitud de devolución de vehículos híbridos.'));
test('principal: nombra Bogotá y otra ciudad', () => esPrincipal('Vehículos eléctricos Bogotá y Medellín'));
test('respaldo: otra ciudad', () => {
  esRespaldo('Solicitud de devolución y/o compensación de vehículos eléctricos o híbridos - Medellín.');
  esRespaldo('Vehículos eléctricos - Cali.');
});
test('"cali" dentro de otra palabra no es ciudad', () => esPrincipal('Vehículos eléctricos - calificación'));
test('respaldo: otro trámite de Devoluciones', () => esRespaldo('Devolución de saldos a favor.'));
test('modo prueba: el principal es Orientación general aduanera', () => {
  assert.equal(clasificar([T(' Orientación general aduanera.')], 'prueba').principales.length, 1);
  assert.equal(clasificar([T('Orientación general aduanera.')], 'normal').respaldo.length, 1);
});
test('mantiene el orden de entrada', () => {
  const r = clasificar([T('Devolución de saldos a favor.'), T('Vehículos híbridos'), T('Otro trámite')], 'normal');
  assert.deepEqual(r.respaldo.map((t) => t.nombre), ['Devolución de saldos a favor.', 'Otro trámite']);
});
test('lista vacía', () => assert.deepEqual(clasificar([], 'normal'), { principales: [], respaldo: [] }));
