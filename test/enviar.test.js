import { test } from 'node:test';
import assert from 'node:assert/strict';
import { credenciales, crearEnviador } from '../src/enviar.js';

test('credenciales: quita los espacios de la contraseña', () => assert.deepEqual(
  credenciales({ GMAIL_USER: 'a@b.co', GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop', EMAIL_TO: 'c@d.co' }),
  { usuario: 'a@b.co', clave: 'abcdefghijklmnop', destino: 'c@d.co' }));
test('credenciales faltantes o vacías: error con los nombres', () => {
  assert.throws(() => credenciales({}), /GMAIL_USER.*GMAIL_APP_PASSWORD.*EMAIL_TO/);
  assert.throws(() => credenciales({ GMAIL_USER: 'a', GMAIL_APP_PASSWORD: '   ', EMAIL_TO: 'c' }), /GMAIL_APP_PASSWORD/);
});
test('el error no muestra valores de secretos', () => {
  assert.throws(() => credenciales({ GMAIL_USER: 'secreto@x.co', GMAIL_APP_PASSWORD: '', EMAIL_TO: 'otro@x.co' }),
    (e) => !/secreto@x\.co|otro@x\.co/.test(e.message));
});
test('sin DRY_RUN y sin secretos: no arranca', () => assert.throws(() => crearEnviador({})));
test('DRY_RUN=1 no necesita secretos', async () => { await crearEnviador({ DRY_RUN: '1' })({ asunto: 'a', texto: 'b' }); });
