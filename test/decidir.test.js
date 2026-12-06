import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decidir, tocaLatido } from '../src/decidir.js';
import { estadoInicial } from '../src/estado.js';

const P = { id: '900', nombre: 'Solicitud de devolución y/o compensación de vehículos eléctricos o híbridos - Bogotá.' };
const R = { id: '901', nombre: 'Devolución de saldos a favor.' };
const T0 = new Date('2026-11-26T12:00:00Z');
const ok = (...tramites) => ({ ok: true, tramites, fecha: null });
const falla = { ok: false, error: 'tiempo agotado' };
const min = (m) => new Date(T0.getTime() + m * 60_000);
const normal = { modo: 'normal', latido: false };
const ini = estadoInicial();
const tipos = (x) => x.eventos.map((e) => e.tipo);

test('sin trámites: nada', () => {
  const x = decidir(ini, ok(), T0, normal);
  assert.deepEqual(x.eventos, []); assert.deepEqual(x.estado, ini);
});
test('aparece el principal: cita con fecha', () => {
  const x = decidir(ini, { ok: true, tramites: [P], fecha: '1 dic, 8:00' }, T0, normal);
  assert.deepEqual(x.eventos, [{ tipo: 'cita', nuevos: [P], fecha: '1 dic, 8:00' }]);
  assert.deepEqual(x.estado.tramites_vistos, [P.nombre]);
});
test('sigue ahí: no repite', () =>
  assert.deepEqual(decidir({ ...ini, tramites_vistos: [P.nombre] }, ok(P), T0, normal).eventos, []));
test('compara sin tildes ni mayúsculas', () => assert.deepEqual(decidir({ ...ini, tramites_vistos: [P.nombre] },
  ok({ id: '900', nombre: 'SOLICITUD DE DEVOLUCION Y/O COMPENSACION DE VEHICULOS ELECTRICOS O HIBRIDOS - BOGOTA' }), T0, normal).eventos, []));
test('desaparece y vuelve: avisa otra vez', () => {
  const e = decidir({ ...ini, tramites_vistos: [P.nombre] }, ok(), T0, normal).estado;
  assert.deepEqual(e.tramites_vistos, []);
  assert.deepEqual(tipos(decidir(e, ok(P), min(5), normal)), ['cita']);
});
test('solo respaldo', () => assert.deepEqual(decidir(ini, ok(R), T0, normal).eventos, [{ tipo: 'respaldo', nuevos: [R] }]));
test('principal y respaldo juntos: un solo correo de cita', () =>
  assert.deepEqual(decidir(ini, ok(P, R), T0, normal).eventos, [{ tipo: 'cita', nuevos: [P, R], fecha: null }]));
test('falla: alerta a la hora, una sola vez', () => {
  let x = decidir(ini, falla, T0, normal);
  assert.deepEqual(x.eventos, []); assert.equal(x.estado.fallando_desde, T0.toISOString());
  x = decidir(x.estado, falla, min(59), normal); assert.deepEqual(x.eventos, []);
  x = decidir(x.estado, falla, min(60), normal);
  assert.deepEqual(x.eventos, [{ tipo: 'falla', error: 'tiempo agotado', fallandoDesde: T0.toISOString() }]);
  assert.equal(x.estado.alerta_falla_enviada, true);
  assert.deepEqual(decidir(x.estado, falla, min(65), normal).eventos, []);
});
test('falla que viene de otro día: la hora se cuenta desde hoy (no hay revisiones de noche ni en fin de semana)', () => {
  const viernes = new Date('2026-12-04T22:55:00Z');      // viernes 5:55 p. m. en Bogotá
  const lunes = new Date('2026-12-07T11:00:00Z');        // lunes 6:00 a. m.
  let x = decidir({ ...ini, fallando_desde: viernes.toISOString() }, falla, lunes, normal);
  assert.deepEqual(x.eventos, []); assert.equal(x.estado.fallando_desde, lunes.toISOString());
  x = decidir(x.estado, falla, new Date('2026-12-07T12:00:00Z'), normal);
  assert.deepEqual(tipos(x), ['falla']);
  x = decidir({ ...ini, fallando_desde: viernes.toISOString(), alerta_falla_enviada: true }, falla, lunes, normal);
  assert.equal(x.estado.fallando_desde, viernes.toISOString(), 'si ya avisó, sigue contando desde el viernes y no repite');
  assert.deepEqual(x.eventos, []);
});
test('la falla no borra lo visto', () => {
  const x = decidir({ ...ini, tramites_vistos: [P.nombre] }, falla, T0, normal);
  assert.deepEqual(x.estado.tramites_vistos, [P.nombre]);
  assert.deepEqual(decidir(x.estado, ok(P), min(5), normal).eventos, []);
});
test('recupera después de la alerta', () => {
  const x = decidir({ ...ini, fallando_desde: T0.toISOString(), alerta_falla_enviada: true }, ok(), min(90), normal);
  assert.deepEqual(x.eventos, [{ tipo: 'recuperado', fallandoDesde: T0.toISOString() }]);
  assert.equal(x.estado.fallando_desde, null); assert.equal(x.estado.alerta_falla_enviada, false);
});
test('recupera sin alerta previa: sin correo', () => {
  const x = decidir({ ...ini, fallando_desde: T0.toISOString() }, ok(), min(10), normal);
  assert.deepEqual(x.eventos, []); assert.equal(x.estado.fallando_desde, null);
});
test('cita y recuperado juntos: la cita va primero', () => assert.deepEqual(
  tipos(decidir({ ...ini, fallando_desde: T0.toISOString(), alerta_falla_enviada: true }, ok(P), min(90), normal)),
  ['cita', 'recuperado']));
test('latido', () => {
  const x = decidir(ini, ok(), T0, { modo: 'normal', latido: true });
  assert.deepEqual(x.eventos, [{ tipo: 'latido', resultado: ok(), fallandoDesde: null }]);
  assert.equal(x.estado.ultimo_latido, T0.toISOString());
});
test('latido mientras falla', () => assert.deepEqual(
  decidir({ ...ini, fallando_desde: T0.toISOString() }, falla, min(10), { modo: 'normal', latido: true }).eventos,
  [{ tipo: 'latido', resultado: falla, fallandoDesde: T0.toISOString() }]));
test('no modifica el estado recibido', () => {
  const e = estadoInicial(); decidir(e, ok(P), T0, normal); assert.deepEqual(e, estadoInicial());
});
// 2026-11-30 es lunes. 12:30Z son las 7:30 en Bogotá.
test('tocaLatido: lunes desde las 7:00 de Bogotá', () => {
  assert.equal(tocaLatido(null, new Date('2026-11-30T12:30:00Z')), true);
  assert.equal(tocaLatido(null, new Date('2026-11-30T11:55:00Z')), false);      // 6:55
  assert.equal(tocaLatido(null, new Date('2026-12-01T03:00:00Z')), true);       // lunes 22:00 en Bogotá
  assert.equal(tocaLatido(null, new Date('2026-12-01T12:30:00Z')), false);      // martes
  assert.equal(tocaLatido(null, T0), false);                                    // jueves
});
test('tocaLatido: si el lunes es festivo, el martes', () => {
  assert.equal(tocaLatido(null, new Date('2027-01-11T12:30:00Z')), false);      // lunes festivo (Reyes)
  assert.equal(tocaLatido(null, new Date('2027-01-12T12:30:00Z')), true);       // martes 7:30
  assert.equal(tocaLatido(null, new Date('2027-01-12T11:55:00Z')), false);      // martes 6:55
});
test('tocaLatido: una vez por semana', () => {
  const lunes = new Date('2026-11-30T12:30:00Z');
  assert.equal(tocaLatido('2026-11-30T12:05:00.000Z', lunes), false);
  assert.equal(tocaLatido('2026-11-23T12:05:00.000Z', lunes), true);
});
