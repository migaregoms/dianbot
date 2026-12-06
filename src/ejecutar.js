import { ESPERA_REINTENTO_MS } from './config.js';
import { esDiaHabil } from './calendario.js';
import { clasificar } from './clasificar.js';
import { redactar } from './correos.js';
import { decidir, tocaLatido } from './decidir.js';
import { estadoInicial } from './estado.js';
import { normalizar } from './normalizar.js';

// Una corrida: revisar (con un reintento), decidir, mandar correos. No toca disco ni red por su cuenta.
export const ejecutar = async ({ modo, estado, revisar, enviar, ahora, esperar, urlCorrida }) => {
  const modoDian = modo === 'prueba' ? 'prueba' : 'normal';
  const momento = ahora();
  // La DIAN no abre citas en fines de semana ni festivos. Así lo cumple también una máquina sin el workflow (Plan B).
  if (modo === 'normal' && !esDiaHabil(momento)) {
    return { estado, guardar: false, codigoSalida: 0, latido: false, resumen: 'modo=normal no es día hábil: no reviso la DIAN' };
  }
  const previo = modo === 'prueba' ? estadoInicial() : estado;
  const latido = modo === 'latido' || (modo === 'normal' && tocaLatido(previo.ultimo_latido, momento));

  const vistos = new Set(previo.tramites_vistos.map(normalizar));
  const buscarFechaPara = (tramites) =>
    clasificar(tramites, modoDian).principales.find((t) => !vistos.has(normalizar(t.nombre))) ?? null;

  let resultado = await revisar(modoDian, { buscarFechaPara });
  if (!resultado.ok) {
    console.warn(`primer intento falló (${resultado.error}); reintento en ${ESPERA_REINTENTO_MS / 1000} s`);
    await esperar(ESPERA_REINTENTO_MS);
    resultado = await revisar(modoDian, { buscarFechaPara });
  }

  const decision = decidir(previo, resultado, momento, { modo: modoDian, latido });
  const eventos = modo === 'prueba' && decision.eventos.length === 0 ? [{ tipo: 'resumen', resultado }] : decision.eventos;
  const resumen = `modo=${modo} ` + (resultado.ok ? `ok ${resultado.tramites.length} trámite(s)` : `falla: ${resultado.error}`)
    + ` correos=[${eventos.map((e) => e.tipo).join(',')}]`;

  for (const evento of eventos) {
    try {
      await enviar(redactar(evento, { modo: modoDian, ahora: momento, urlCorrida }));
    } catch (e) {
      // Sin guardar: la próxima corrida vuelve a intentar el aviso. El código 1 hace que GitHub avise.
      console.error(`no se pudo enviar el correo "${evento.tipo}": ${e.message}`);
      return { estado: decision.estado, guardar: false, codigoSalida: 1, latido, resumen: `${resumen} ERROR de envío` };
    }
  }
  return { estado: decision.estado, guardar: modo !== 'prueba', codigoSalida: 0, latido, resumen };
};
