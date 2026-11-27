import { ALERTA_FALLA_MS, BOGOTA_UTC_OFFSET_MS, LATIDO_HORA_BOGOTA } from './config.js';
import { clasificar } from './clasificar.js';
import { normalizar } from './normalizar.js';

/** @typedef {import('./estado.js').Estado} Estado */
/** @typedef {import('./dian.js').Tramite} Tramite */
/** @typedef {import('./dian.js').Resultado} Resultado */
/**
 * @typedef {{ tipo: 'cita', nuevos: Tramite[], fecha: string|null }
 *   | { tipo: 'respaldo', nuevos: Tramite[] }
 *   | { tipo: 'falla', error: string, fallandoDesde: string }
 *   | { tipo: 'recuperado', fallandoDesde: string|null }
 *   | { tipo: 'latido', resultado: Resultado, fallandoDesde: string|null }
 *   | { tipo: 'resumen', resultado: Resultado }} Evento
 */

// Qué correos mandar y cómo queda el estado (spec 5.4). No modifica sus argumentos.
/** @returns {{ estado: Estado, eventos: Evento[] }} */
export const decidir = (estado, resultado, ahora, { modo, latido }) => {
  const eventos = [];
  let nuevo;
  if (resultado.ok) {
    const vistos = new Set(estado.tramites_vistos.map(normalizar));
    const nuevos = resultado.tramites.filter((t) => !vistos.has(normalizar(t.nombre)));
    if (nuevos.length) {
      eventos.push(clasificar(nuevos, modo).principales.length
        ? { tipo: 'cita', nuevos, fecha: resultado.fecha }
        : { tipo: 'respaldo', nuevos });
    }
    if (estado.alerta_falla_enviada) eventos.push({ tipo: 'recuperado', fallandoDesde: estado.fallando_desde });
    nuevo = { ...estado, tramites_vistos: resultado.tramites.map((t) => t.nombre), fallando_desde: null, alerta_falla_enviada: false };
  } else {
    // En una falla la lista vista no se toca: no se sabe qué hay.
    const fallandoDesde = estado.fallando_desde ?? ahora.toISOString();
    const alertar = !estado.alerta_falla_enviada && ahora - new Date(fallandoDesde) >= ALERTA_FALLA_MS;
    if (alertar) eventos.push({ tipo: 'falla', error: resultado.error, fallandoDesde });
    nuevo = { ...estado, tramites_vistos: [...estado.tramites_vistos], fallando_desde: fallandoDesde, alerta_falla_enviada: estado.alerta_falla_enviada || alertar };
  }
  if (latido) {
    eventos.push({ tipo: 'latido', resultado, fallandoDesde: nuevo.fallando_desde });
    nuevo.ultimo_latido = ahora.toISOString();
  }
  return { estado: nuevo, eventos };
};

// Lunes desde las 7:00 de Bogotá, una vez por semana: lo manda la primera revisión normal que cumpla.
export const tocaLatido = (ultimoLatido, ahora) => {
  const bogota = new Date(ahora.getTime() + BOGOTA_UTC_OFFSET_MS);
  if (bogota.getUTCDay() !== 1 || bogota.getUTCHours() < LATIDO_HORA_BOGOTA) return false;
  return ultimoLatido == null || ahora - new Date(ultimoLatido) >= 24 * 3_600_000;
};
