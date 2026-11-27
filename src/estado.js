import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** @typedef {{ tramites_vistos: string[], fallando_desde: string|null, alerta_falla_enviada: boolean, ultimo_latido: string|null }} Estado */

/** @returns {Estado} */
export const estadoInicial = () => ({ tramites_vistos: [], fallando_desde: null, alerta_falla_enviada: false, ultimo_latido: null });

// Un archivo ausente o dañado no detiene al bot: arranca con el estado inicial.
/** @returns {Estado} */
export const leerEstado = (ruta) => {
  if (!existsSync(ruta)) return estadoInicial();
  try {
    const leido = JSON.parse(readFileSync(ruta, 'utf8'));
    if (typeof leido !== 'object' || leido === null || Array.isArray(leido)) throw new Error('no es un objeto');
    return { ...estadoInicial(), ...leido };
  } catch (e) {
    console.warn(`estado inválido en ${ruta}, empiezo de cero: ${e.message}`);
    return estadoInicial();
  }
};

export const guardarEstado = (ruta, estado) => {
  mkdirSync(dirname(ruta), { recursive: true });
  writeFileSync(ruta, JSON.stringify(estado, null, 2) + '\n');
};
