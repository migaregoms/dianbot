import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ejecutar } from '../src/ejecutar.js';
import { estadoInicial } from '../src/estado.js';

const P = { id: '900', nombre: 'Solicitud de devolución y/o compensación de vehículos eléctricos o híbridos - Bogotá.' };
const R = { id: '901', nombre: 'Devolución de saldos a favor.' };
const ADUANAS = { id: '795', nombre: 'Orientación general aduanera.' };
const T0 = new Date('2026-11-26T12:00:00Z');
const ok = (...tramites) => ({ ok: true, tramites, fecha: null });
const falla = { ok: false, error: 'tiempo agotado' };

const base = ({ resultados = [ok()], ...args } = {}) => {
  const b = { enviados: [], esperas: [], llamadas: [] };
  b.args = {
    modo: 'normal', estado: estadoInicial(), urlCorrida: null, ahora: () => T0,
    esperar: async (ms) => { b.esperas.push(ms); },
    revisar: async (modoDian, opciones) => { b.llamadas.push({ modoDian, opciones }); return resultados.shift(); },
    enviar: async (c) => { b.enviados.push(c); },
    ...args,
  };
  return b;
};
const asuntos = (b) => b.enviados.map((c) => c.asunto);

test('reintenta una sola vez a los 45 s', async () => {
  const b = base({ resultados: [falla, ok()] }); const r = await ejecutar(b.args);
  assert.equal(b.llamadas.length, 2); assert.deepEqual(b.esperas, [45_000]);
  assert.equal(r.estado.fallando_desde, null); assert.equal(r.codigoSalida, 0);
});
test('sin falla no espera', async () => { const b = base(); await ejecutar(b.args); assert.deepEqual(b.esperas, []); });
test('dos fallas: queda fallando, código 0 y guarda', async () => {
  const b = base({ resultados: [falla, falla] }); const r = await ejecutar(b.args);
  assert.equal(b.llamadas.length, 2); assert.equal(r.estado.fallando_desde, T0.toISOString());
  assert.equal(r.codigoSalida, 0); assert.equal(r.guardar, true); assert.deepEqual(b.enviados, []);
});
test('cita: envía el correo', async () => {
  const b = base({ resultados: [ok(P)] }); await ejecutar(b.args);
  assert.deepEqual(asuntos(b), ['DIAN: HAY CITA devolución vehículo eléctrico/híbrido (Bogotá)']);
});
test('si el correo falla: no guarda y código 1', async () => {
  const b = base({ resultados: [ok(P)], enviar: async () => { throw new Error('smtp'); } });
  const r = await ejecutar(b.args); assert.equal(r.guardar, false); assert.equal(r.codigoSalida, 1);
});
test('prueba sin trámites: resumen y no guarda', async () => {
  const b = base({ modo: 'prueba' }); const r = await ejecutar(b.args);
  assert.equal(b.llamadas[0].modoDian, 'prueba');
  assert.deepEqual(asuntos(b), ['[PRUEBA] DianBOT: resultado de la prueba']); assert.equal(r.guardar, false);
});
test('prueba con Aduanas: correo de cita aunque el estado ya lo tenga', async () => {
  const b = base({ modo: 'prueba', resultados: [ok(ADUANAS)], estado: { ...estadoInicial(), tramites_vistos: [ADUANAS.nombre] } });
  await ejecutar(b.args); assert.ok(asuntos(b)[0].startsWith('[PRUEBA] DIAN: HAY CITA'));
});
test('prueba que falla dos veces: resumen con el error', async () => {
  const b = base({ modo: 'prueba', resultados: [falla, falla] }); await ejecutar(b.args);
  assert.ok(b.enviados[0].texto.includes('tiempo agotado'));
});
test('latido: revisa Devoluciones y manda "sigo activo"', async () => {
  const b = base({ modo: 'latido' }); const r = await ejecutar(b.args);
  assert.equal(b.llamadas[0].modoDian, 'normal'); assert.deepEqual(asuntos(b), ['DianBOT: sigo activo']);
  assert.equal(r.latido, true);
});
test('modo normal el lunes 7:30 de Bogotá: también manda latido', async () => {
  const b = base({ ahora: () => new Date('2026-11-30T12:30:00Z') }); const r = await ejecutar(b.args);
  assert.deepEqual(asuntos(b), ['DianBOT: sigo activo']); assert.equal(r.latido, true);
});
test('modo normal un jueves: sin latido', async () => {
  const b = base(); const r = await ejecutar(b.args);
  assert.deepEqual(b.enviados, []); assert.equal(r.latido, false);
});
test('modo prueba el lunes: sin latido', async () => {
  const b = base({ modo: 'prueba', ahora: () => new Date('2026-11-30T12:30:00Z') }); const r = await ejecutar(b.args);
  assert.equal(r.latido, false);
});
test('modo normal en día no hábil: no revisa, no envía y no guarda', async () => {
  const b = base({ ahora: () => new Date('2026-12-08T15:00:00Z') }); const r = await ejecutar(b.args);   // martes festivo
  assert.equal(b.llamadas.length, 0); assert.deepEqual(b.enviados, []);
  assert.equal(r.guardar, false); assert.equal(r.codigoSalida, 0); assert.equal(r.latido, false);
  assert.match(r.resumen, /no es día hábil/);
});
test('prueba y latido corren también en días no hábiles', async () => {
  for (const modo of ['prueba', 'latido']) {
    const b = base({ modo, ahora: () => new Date('2026-12-06T15:00:00Z') }); await ejecutar(b.args);   // domingo
    assert.equal(b.llamadas.length, 1, modo);
  }
});
test('buscarFechaPara: solo el primer principal nuevo', async () => {
  const visto = base({ estado: { ...estadoInicial(), tramites_vistos: [P.nombre] } }); await ejecutar(visto.args);
  assert.equal(visto.llamadas[0].opciones.buscarFechaPara([P, R]), null);
  const nuevo = base(); await ejecutar(nuevo.args);
  assert.deepEqual(nuevo.llamadas[0].opciones.buscarFechaPara([R, P]), P);
});
test('resumen: una línea con modo, resultado y correos', async () => {
  const b = base({ resultados: [ok(P)] }); const r = await ejecutar(b.args);
  assert.match(r.resumen, /normal/); assert.match(r.resumen, /1 trámite/); assert.match(r.resumen, /cita/);
  assert.ok(!r.resumen.includes('\n'));
});
