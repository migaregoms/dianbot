export const URL_DIAN = 'https://agendamiento.dian.gov.co/';
export const MODOS_DIAN = {
  normal: { categoriaTexto: 'Devoluciones.', categoriaCodigo: '13', ruta: 'Persona natural → Videoatención → Devoluciones' },
  prueba: { categoriaTexto: 'Aduanas.', categoriaCodigo: '8', ruta: 'Persona natural → Videoatención → Aduanas' },
};
export const CIUDAD = 'bogota';
export const OTRAS_CIUDADES = ['bucaramanga', 'cali', 'manizales', 'medellin'];
export const TRAMITE_PRUEBA = 'orientacion general aduanera';
export const ALERTA_FALLA_MS = 60 * 60_000;
export const ESPERA_REINTENTO_MS = 45_000;
export const LIMITE_REVISION_MS = 210_000;   // el 2026-11-27 la página tardó ~55 s y cada clic ~20–36 s
export const LIMITE_LLAMADA_MS = 60_000;     // espera de cada respuesta de ValidadorValidar tras un clic
export const LIMITE_FECHA_MS = 60_000;
export const LATIDO_HORA_BOGOTA = 7;   // primer día hábil de la semana desde las 7:00 a. m.
export const BOGOTA_UTC_OFFSET_MS = -5 * 3_600_000;   // Colombia no tiene horario de verano
