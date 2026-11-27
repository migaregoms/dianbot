import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conLimite, esperarLlamada } from '../src/pagina.js';

test('esperarLlamada: solo acepta llamadas desde la posición dada', async () => {
  const log = [{ detalle: 'a', peticion: 'vieja' }, { detalle: 'b' }, { detalle: 'a', peticion: 'nueva' }];
  assert.equal((await esperarLlamada(log, 'a', 1)).peticion, 'nueva');
});
test('esperarLlamada: si no llega, error con el nombre', async () =>
  assert.rejects(esperarLlamada([{ detalle: 'a' }], 'manejadorEncontroColas', 1, 300), /no llegó manejadorEncontroColas/));
test('conLimite: corta la promesa lenta', async () => {
  await assert.rejects(conLimite(new Promise(() => {}), 50, 'tiempo agotado'), /tiempo agotado/);
  assert.equal(await conLimite(Promise.resolve(7), 50, 'x'), 7);
});
