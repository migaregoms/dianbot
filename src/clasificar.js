import { CIUDAD, OTRAS_CIUDADES, TRAMITE_PRUEBA } from './config.js';
import { normalizar } from './normalizar.js';

const palabra = (n, p) => new RegExp(`\\b${p}\\b`).test(n);

// Regla 5.2 del spec: principal = eléctricos/híbridos de Bogotá, o sin ciudad (para no perder el aviso).
const esPrincipal = (nombre, modo) => {
  const n = normalizar(nombre);
  if (modo === 'prueba') return n === TRAMITE_PRUEBA;
  if (!/electric|hibrid/.test(n)) return false;
  return palabra(n, CIUDAD) || !OTRAS_CIUDADES.some((c) => palabra(n, c));
};

/** @returns {{ principales: import('./dian.js').Tramite[], respaldo: import('./dian.js').Tramite[] }} */
export const clasificar = (tramites, modo) => ({
  principales: tramites.filter((t) => esPrincipal(t.nombre, modo)),
  respaldo: tramites.filter((t) => !esPrincipal(t.nombre, modo)),
});
