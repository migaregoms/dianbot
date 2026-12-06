import { BOGOTA_UTC_OFFSET_MS } from './config.js';

// Días hábiles de Colombia: lunes a viernes sin festivos. La DIAN no abre citas en fines de semana ni festivos.
// Festivos: Ley 51 de 1983 (Emiliani: los movibles pasan al lunes siguiente) y Ley 2578 de 2026 (Virgen de Chiquinquirá).
const FIJOS = ['01-01', '05-01', '07-20', '08-07', '12-08', '12-25'];
const AL_LUNES = ['01-06', '03-19', '06-29', '07-09', '08-15', '10-12', '11-01', '11-11'];
const DESDE_PASCUA = { jueves_santo: -3, viernes_santo: -2 };
const DESDE_PASCUA_AL_LUNES = { ascension: 39, corpus: 60, sagrado_corazon: 68 };   // de jueves/viernes al lunes siguiente

const dia = (anio, mes, d) => new Date(Date.UTC(anio, mes - 1, d));
const sumar = (fecha, dias) => new Date(fecha.getTime() + dias * 86_400_000);
const alLunes = (fecha) => sumar(fecha, (8 - fecha.getUTCDay()) % 7);
const iso = (fecha) => fecha.toISOString().slice(0, 10);

// Domingo de Pascua (algoritmo de Meeus/Jones/Butcher, calendario gregoriano).
const pascua = (anio) => {
  const a = anio % 19, b = Math.floor(anio / 100), c = anio % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  return dia(anio, mes, ((h + l - 7 * m + 114) % 31) + 1);
};

const mesDia = (anio, md) => dia(anio, Number(md.slice(0, 2)), Number(md.slice(3)));

/** @returns {string[]} festivos del año como 'AAAA-MM-DD', en orden */
export const festivos = (anio) => {
  const p = pascua(anio);
  return [
    ...FIJOS.map((md) => mesDia(anio, md)),
    ...AL_LUNES.map((md) => alLunes(mesDia(anio, md))),
    ...Object.values(DESDE_PASCUA).map((n) => sumar(p, n)),
    ...Object.values(DESDE_PASCUA_AL_LUNES).map((n) => alLunes(sumar(p, n))),
  ].map(iso).sort();
};

// La fecha de Bogotá como un Date en UTC a medianoche, para comparar días sin depender de la zona del servidor.
const diaBogota = (ahora) => {
  const b = new Date(ahora.getTime() + BOGOTA_UTC_OFFSET_MS);
  return dia(b.getUTCFullYear(), b.getUTCMonth() + 1, b.getUTCDate());
};
const habil = (d) => d.getUTCDay() >= 1 && d.getUTCDay() <= 5 && !festivos(d.getUTCFullYear()).includes(iso(d));

export const esDiaHabil = (ahora) => habil(diaBogota(ahora));

// El primer día hábil de la semana (lunes a viernes): el lunes, o el martes si el lunes es festivo, y así.
export const esPrimerDiaHabilDeLaSemana = (ahora) => {
  const hoy = diaBogota(ahora);
  if (!habil(hoy)) return false;
  for (let d = sumar(hoy, -1); d.getUTCDay() >= 1; d = sumar(d, -1)) if (habil(d)) return false;
  return true;
};
