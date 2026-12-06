import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esDiaHabil, esPrimerDiaHabilDeLaSemana, festivos } from '../src/calendario.js';

// Festivos de Colombia: Ley 51 de 1983 (Emiliani) y Ley 2578 de 2026 (Virgen de Chiquinquirá).
test('festivos de 2026', () => assert.deepEqual(festivos(2026), [
  '2026-01-01', '2026-01-12', '2026-03-23', '2026-04-02', '2026-04-03', '2026-05-01', '2026-05-18', '2026-06-08',
  '2026-06-15', '2026-06-29', '2026-07-13', '2026-07-20', '2026-08-07', '2026-08-17', '2026-10-12', '2026-11-02', '2026-11-16',
  '2026-12-08', '2026-12-25',
]));
test('festivos de 2027', () => assert.deepEqual(festivos(2027), [
  '2027-01-01', '2027-01-11', '2027-03-22', '2027-03-25', '2027-03-26', '2027-05-01', '2027-05-10', '2027-05-31',
  '2027-06-07', '2027-07-05', '2027-07-12', '2027-07-20', '2027-08-07', '2027-08-16', '2027-10-18', '2027-11-01', '2027-11-15',
  '2027-12-08', '2027-12-25',
]));

const bogota = (fechaHora) => new Date(`${fechaHora}-05:00`);
test('esDiaHabil: lunes a viernes que no son festivo', () => {
  assert.equal(esDiaHabil(bogota('2026-12-07T10:00')), true);    // lunes
  assert.equal(esDiaHabil(bogota('2026-12-08T10:00')), false);   // martes festivo (Inmaculada Concepción)
  assert.equal(esDiaHabil(bogota('2026-12-05T10:00')), false);   // sábado
  assert.equal(esDiaHabil(bogota('2026-12-06T10:00')), false);   // domingo
  assert.equal(esDiaHabil(bogota('2027-03-25T10:00')), false);   // Jueves Santo
});
test('esDiaHabil usa la fecha de Bogotá, no la de UTC', () => {
  assert.equal(esDiaHabil(new Date('2026-12-08T03:00:00Z')), true);    // lunes 7, 22:00 en Bogotá
  assert.equal(esDiaHabil(new Date('2026-12-05T04:00:00Z')), true);    // viernes 4, 23:00 en Bogotá
});
test('esPrimerDiaHabilDeLaSemana: el lunes, o el siguiente si el lunes es festivo', () => {
  assert.equal(esPrimerDiaHabilDeLaSemana(bogota('2026-12-07T10:00')), true);    // lunes
  assert.equal(esPrimerDiaHabilDeLaSemana(bogota('2026-12-09T10:00')), false);   // miércoles
  assert.equal(esPrimerDiaHabilDeLaSemana(bogota('2027-01-11T10:00')), false);   // lunes festivo (Reyes)
  assert.equal(esPrimerDiaHabilDeLaSemana(bogota('2027-01-12T10:00')), true);    // martes después del festivo
  assert.equal(esPrimerDiaHabilDeLaSemana(bogota('2027-01-13T10:00')), false);
  assert.equal(esPrimerDiaHabilDeLaSemana(bogota('2026-12-06T10:00')), false);   // domingo
});
