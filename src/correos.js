import { MODOS_DIAN, URL_DIAN } from './config.js';

const formato = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', dateStyle: 'long', timeStyle: 'short', hourCycle: 'h23' });
export const formatearHoraBogota = (fecha) => formato.format(fecha);
const hora = (iso) => (iso ? formatearHoraBogota(new Date(iso)) : 'sin dato');

const ASUNTOS = {
  cita: 'DIAN: HAY CITA devolución vehículo eléctrico/híbrido (Bogotá)',
  respaldo: 'DIAN: apareció un trámite en Videoatención → Devoluciones',
  falla: 'DianBOT: no puedo revisar la DIAN desde hace 1 hora',
  recuperado: 'DianBOT: volví a revisar con normalidad',
  latido: 'DianBOT: sigo activo',
  resumen: 'DianBOT: resultado de la prueba',
};

const describir = (resultado) => resultado.ok
  ? [`Revisión correcta: ${resultado.tramites.length} trámite(s)`, ...resultado.tramites.map((t) => `- ${t.nombre}`)]
  : [`No se pudo revisar: ${resultado.error}`];

/** @returns {{ asunto: string, texto: string }} */
export const redactar = (evento, { modo, ahora, urlCorrida }) => {
  const asunto = (modo === 'prueba' ? '[PRUEBA] ' : '') + ASUNTOS[evento.tipo];
  let lineas;
  switch (evento.tipo) {
    case 'cita':
    case 'respaldo':
      lineas = [
        evento.tipo === 'cita' ? 'Apareció el trámite que buscas:' : 'Apareció un trámite nuevo:',
        ...evento.nuevos.map((t) => `- ${t.nombre}`),
        '',
        evento.fecha ? `Fechas con cupo: ${evento.fecha}` : 'No se pudo ver la fecha; entra ya.',
        '',
        `Entra a ${URL_DIAN}`,
        `Pasos: ${MODOS_DIAN[modo].ruta} → trámite`,
        '',
        `Detectado: ${formatearHoraBogota(ahora)} (hora de Bogotá)`,
      ];
      break;
    case 'falla':
      lineas = [
        'El bot lleva 1 hora sin poder revisar la DIAN. Mientras tanto no sabrá si abren citas.',
        `Último error: ${evento.error}`,
        `Fallando desde: ${hora(evento.fallandoDesde)}`,
        ...(urlCorrida ? [`Corrida: ${urlCorrida}`] : []),
      ];
      break;
    case 'recuperado':
      lineas = [`El bot volvió a revisar la DIAN. Estaba fallando desde ${hora(evento.fallandoDesde)}.`];
      break;
    case 'latido':
      lineas = [
        'El bot sigue revisando la DIAN cada 5 minutos, en días hábiles de 6:00 a. m. a 6:00 p. m. (hora de Bogotá).',
        ...describir(evento.resultado),
        ...(evento.fallandoDesde ? [`Fallando desde: ${hora(evento.fallandoDesde)}`] : []),
      ];
      break;
    case 'resumen':
      lineas = [`Ruta: ${MODOS_DIAN[modo].ruta}`, ...describir(evento.resultado)];
      break;
    default:
      throw new Error(`evento desconocido: ${evento.tipo}`);
  }
  if (evento.tipo !== 'cita' && evento.tipo !== 'respaldo') lineas.push('', `Hora: ${formatearHoraBogota(ahora)} (hora de Bogotá)`);
  return { asunto, texto: lineas.join('\n') + '\n' };
};
