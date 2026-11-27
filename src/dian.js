/** @typedef {'normal'|'prueba'} ModoDian */
/** @typedef {{ id: string, nombre: string }} Tramite */
/** @typedef {{ ok: true, tramites: Tramite[], fecha: string|null } | { ok: false, error: string }} Resultado */

const falla = (detalle) => ({ ok: false, error: `respuesta inesperada: ${detalle}` });

// Lee la respuesta de ValidadorValidar a manejadorEncontroColas. Lo que no se entienda es falla, nunca "no hay".
export const parsearColas = (respuesta) => {
  let d;
  try {
    d = JSON.parse(JSON.parse(respuesta).d);
  } catch {
    return falla(String(respuesta).slice(0, 80) || 'vacía');
  }
  if (d?.DetalleAdicional === 'manejadorNoEncontroColas') return { ok: true, tramites: [] };
  if (d?.DetalleAdicional !== 'manejadorEncontroColas' || d.Encontrado !== true) return falla(`${d?.DetalleAdicional} Encontrado=${d?.Encontrado}`);
  const lista = d.ObjetosEncontrados?.[0];
  if (!Array.isArray(lista) || lista.length === 0) return falla('lista de trámites vacía o ausente');
  if (!lista.every((x) => typeof x?.Nombre === 'string' && x.IdEspecialidad != null)) return falla('trámite sin Nombre o IdEspecialidad');
  return { ok: true, tramites: lista.map((x) => ({ id: String(x.IdEspecialidad), nombre: x.Nombre.trim() })) };
};

// Código de categoría que el sitio pidió: …,"Nombre","<tipoCliente>","<categoría>","<tipoEspecialidad>"]
export const categoriaDePeticion = (peticion) => peticion.match(/"Nombre","\d+","(\d+)","\d+"\]/)?.[1] ?? null;
