import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatearHoraBogota, redactar } from '../src/correos.js';

const P = { id: '900', nombre: 'Solicitud de devolución y/o compensación de vehículos eléctricos o híbridos - Bogotá.' };
const R = { id: '901', nombre: 'Devolución de saldos a favor.' };
const ADUANAS = { id: '795', nombre: 'Orientación general aduanera.' };
const T0 = new Date('2026-11-26T12:00:00Z');
const ok = (...tramites) => ({ ok: true, tramites, fecha: null });
const AHORA = new Date('2026-11-27T00:15:00Z');            // 26 nov, 19:15 en Bogotá
const ctx = { modo: 'normal', ahora: AHORA, urlCorrida: null };
const tiene = (texto, ...partes) => partes.forEach((p) => assert.ok(texto.includes(p), p));

test('hora de Bogotá', () => { const h = formatearHoraBogota(AHORA); assert.match(h, /26/); assert.match(h, /19:15/); });
test('cita sin fecha', () => {
  const c = redactar({ tipo: 'cita', nuevos: [P], fecha: null }, ctx);
  assert.equal(c.asunto, 'DIAN: HAY CITA devolución vehículo eléctrico/híbrido (Bogotá)');
  tiene(c.texto, P.nombre, 'https://agendamiento.dian.gov.co/', 'Persona natural → Videoatención → Devoluciones',
    'No se pudo ver la fecha', '19:15');
});
test('cita con fechas', () => tiene(redactar({ tipo: 'cita', nuevos: [P], fecha: '1 dic, 7 dic' }, ctx).texto,
  'Fechas con cupo: 1 dic, 7 dic'));
test('asuntos', () => {
  assert.equal(redactar({ tipo: 'respaldo', nuevos: [R] }, ctx).asunto, 'DIAN: apareció un trámite en Videoatención → Devoluciones');
  assert.equal(redactar({ tipo: 'falla', error: 'x', fallandoDesde: T0.toISOString() }, ctx).asunto, 'DianBOT: no puedo revisar la DIAN desde hace 1 hora');
  assert.equal(redactar({ tipo: 'recuperado', fallandoDesde: T0.toISOString() }, ctx).asunto, 'DianBOT: volví a revisar con normalidad');
  assert.equal(redactar({ tipo: 'latido', resultado: ok(), fallandoDesde: null }, ctx).asunto, 'DianBOT: sigo activo');
  assert.equal(redactar({ tipo: 'resumen', resultado: ok() }, ctx).asunto, 'DianBOT: resultado de la prueba');
});
test('respaldo: nombres y pasos', () => tiene(redactar({ tipo: 'respaldo', nuevos: [R] }, ctx).texto,
  R.nombre, 'https://agendamiento.dian.gov.co/', 'Persona natural → Videoatención → Devoluciones', '19:15'));
test('falla: error, hora y enlace a la corrida', () => tiene(
  redactar({ tipo: 'falla', error: 'tiempo agotado', fallandoDesde: '2026-11-26T23:00:00.000Z' },
    { ...ctx, urlCorrida: 'https://github.com/x/y/actions/runs/1' }).texto,
  'tiempo agotado', '18:00', 'https://github.com/x/y/actions/runs/1'));
test('recuperado: desde cuándo fallaba', () => tiene(
  redactar({ tipo: 'recuperado', fallandoDesde: '2026-11-26T23:00:00.000Z' }, ctx).texto, '18:00'));
test('modo prueba: prefijo y ruta de Aduanas', () => {
  const c = redactar({ tipo: 'cita', nuevos: [ADUANAS], fecha: null }, { ...ctx, modo: 'prueba' });
  assert.ok(c.asunto.startsWith('[PRUEBA] DIAN: HAY CITA'));
  tiene(c.texto, 'Persona natural → Videoatención → Aduanas');
});
test('latido y resumen describen el resultado', () => {
  tiene(redactar({ tipo: 'latido', resultado: ok(), fallandoDesde: null }, ctx).texto, '0 trámite(s)', 'días hábiles de 6:00 a. m. a 6:00 p. m.');
  tiene(redactar({ tipo: 'latido', resultado: { ok: false, error: 'x' }, fallandoDesde: '2026-11-26T23:00:00.000Z' }, ctx).texto,
    'No se pudo revisar: x', 'Fallando desde', '18:00');
  tiene(redactar({ tipo: 'resumen', resultado: ok(ADUANAS) }, { ...ctx, modo: 'prueba' }).texto, '1 trámite(s)', ADUANAS.nombre);
  tiene(redactar({ tipo: 'resumen', resultado: { ok: false, error: 'sin respuesta' } }, { ...ctx, modo: 'prueba' }).texto, 'sin respuesta');
});
