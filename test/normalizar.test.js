import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizar } from '../src/normalizar.js';

test('quita tildes, mayúsculas, espacios de más y punto final', () => {
  assert.equal(normalizar('  Solicitud de DEVOLUCIÓN  y/o   compensación. '), 'solicitud de devolucion y/o compensacion');
  assert.equal(normalizar('Bogotá D.C.'), 'bogota d.c');
  assert.equal(normalizar('Híbridos'), 'hibridos');
});

test('quita el espacio inicial que manda la DIAN', () => {
  assert.equal(normalizar(' Orientación general aduanera.'), 'orientacion general aduanera');
});
