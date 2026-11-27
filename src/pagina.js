// Ayudas para el WebPlayer de la DIAN (spec 6 y 11): clics de mouse reales y escucha de ValidadorValidar.
import { LIMITE_LLAMADA_MS } from './config.js';

const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
export { pausa };

// element.click() no funciona en el sitio: se hace scroll y clic con el mouse en el centro de la caja.
export const clicReal = async (loc) => {
  await loc.waitFor({ state: 'visible', timeout: 15_000 });
  await loc.scrollIntoViewIfNeeded({ timeout: 5_000 }).catch(() => {});
  const caja = await loc.boundingBox();
  if (!caja) throw new Error('el elemento no tiene caja visible');
  await loc.page().mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2);
};

// Guarda cada llamada a ValidadorValidar como { detalle, peticion, respuesta }.
export const escucharValidador = (page) => {
  const log = [];
  page.on('response', async (r) => {
    if (!r.url().includes('ValidadorValidar')) return;
    const peticion = r.request().postData() ?? '';
    let respuesta = '';
    try { respuesta = await r.text(); } catch {}
    log.push({ detalle: peticion.match(/"DetalleAdicional":"(\w+)"/)?.[1] ?? '?', peticion, respuesta });
  });
  return log;
};

// Espera la primera llamada con ese detalle que haya llegado desde la posición `desde` del log.
export const esperarLlamada = async (log, detalle, desde, maxMs = LIMITE_LLAMADA_MS) => {
  for (const fin = Date.now() + maxMs; Date.now() < fin; await pausa(250)) {
    const llamada = log.slice(desde).find((l) => l.detalle === detalle);
    if (llamada) return llamada;
  }
  throw new Error(`no llegó ${detalle}`);
};

export const conLimite = (promesa, ms, mensaje) => {
  let t;
  const limite = new Promise((_, falla) => { t = setTimeout(() => falla(new Error(mensaje)), ms); });
  return Promise.race([promesa, limite]).finally(() => clearTimeout(t));
};
