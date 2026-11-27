import { clicReal, escucharValidador, esperarLlamada, pausa } from './pagina.js';

// Las fechas llegan como medianoche UTC del día del calendario (spec 11c): se leen en UTC.
const formato = new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });

// Respuesta de manejadorEncontroFechas → hasta 3 fechas con cupo en texto, o null si no se entiende.
/** @returns {string|null} */
export const parsearFechas = (respuesta) => {
  let d;
  try { d = JSON.parse(JSON.parse(respuesta).d); } catch { return null; }
  if (d?.DetalleAdicional !== 'manejadorEncontroFechas' || d.Encontrado !== true) return null;
  const lista = d.ObjetosEncontrados?.[0];
  if (!Array.isArray(lista)) return null;
  const dias = [...new Set(lista.filter((x) => typeof x === 'string' && !Number.isNaN(Date.parse(x))))]
    .sort((a, b) => Date.parse(a) - Date.parse(b))
    .slice(0, 3);
  return dias.length ? dias.map((x) => formato.format(new Date(x)).replace(',', '')).join(', ') : null;
};

// Desde la lista de trámites (paso 1): elige el trámite y pulsa Siguiente una vez para llegar al paso 2.
// Lee las fechas de la llamada que hace el sitio. No elige día ni hora y nunca llega al paso 3 (reCAPTCHA).
/** @returns {Promise<string|null>} */
export const intentarFecha = async (page, tramite, modo) => {
  const log = escucharValidador(page);
  await pausa(3_000);
  await page.locator('[nombrecontrol="Servicios"] select').first().selectOption(tramite.id);
  await pausa(2_000);
  await clicReal(page.locator('[nombrecontrol="btnSiguiente"]').filter({ visible: true }).first());
  const fechas = await esperarLlamada(log, 'manejadorEncontroFechas', 0);
  return parsearFechas(fechas.respuesta);
};
