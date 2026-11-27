import { chromium, webkit } from 'playwright';
import { LIMITE_FECHA_MS, LIMITE_LLAMADA_MS, LIMITE_REVISION_MS, MODOS_DIAN, URL_DIAN } from './config.js';
import { intentarFecha } from './fecha.js';
import { clicReal, conLimite, escucharValidador, esperarLlamada, pausa } from './pagina.js';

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

const NAVEGADORES = { webkit, chromium };

// Una visita: Inicio → Persona natural → Videoatención → categoría, y lee la lista de trámites.
// Nunca lanza: todo error es { ok: false, error: '<paso>: <mensaje>' }.
/** @returns {Promise<Resultado>} */
export const revisarDian = async (modo, { navegador = 'webkit', buscarFechaPara = () => null, url = URL_DIAN } = {}) => {
  const { categoriaTexto, categoriaCodigo } = MODOS_DIAN[modo];
  let paso = 'abrir navegador';
  let browser = null;
  let vencido = false;
  try {
    const tipo = NAVEGADORES[navegador];
    if (!tipo) throw new Error(`navegador desconocido: ${navegador}`);
    const lista = async () => {
      browser = await tipo.launch();
      if (vencido) { await browser.close().catch(() => {}); throw new Error('tiempo agotado'); }
      const page = await browser.newPage({ viewport: { width: 1280, height: 1600 } });
      page.setDefaultTimeout(LIMITE_LLAMADA_MS);
      const log = escucharValidador(page);

      paso = 'cargar página';
      await page.goto(url, { waitUntil: 'load', timeout: 90_000 });
      await page.locator('[nombrecontrol="btnSolicitarCita"]').first().waitFor({ state: 'attached', timeout: 90_000 });
      await page.waitForFunction(() => document.body.innerText.includes('Agendar cita'), null, { timeout: 60_000 });
      await pausa(3_000);

      const clic = async (nombre, loc, detalle, espera) => {
        paso = `clic ${nombre}`;
        const desde = log.length;
        await clicReal(loc.filter({ visible: true }).first());
        paso = `esperar ${detalle}`;
        const llamada = await esperarLlamada(log, detalle, desde);
        await pausa(espera);
        return llamada;
      };
      await clic('Inicio', page.locator('[nombrecontrol="btnSolicitarCita"]'), 'manejadorEncontroTiposCliente', 1_500);
      await clic('Persona natural', page.locator('img[src*="PersonaNatural"]'), 'manejadorEncontroTiposEspecialidad', 1_500);
      await clic('Video', page.locator('img[src*="Video"]'), 'manejadorEncontroCategoria', 2_000);
      const colas = await clic(categoriaTexto, page.getByText(categoriaTexto, { exact: true }), 'manejadorEncontroColas', 0);

      paso = 'leer trámites';
      const codigo = categoriaDePeticion(colas.peticion);
      if (codigo !== categoriaCodigo) return { resultado: { ok: false, error: `categoría inesperada: ${codigo}` } };
      return { resultado: parsearColas(colas.respuesta), page };
    };
    const { resultado, page } = await conLimite(lista(), LIMITE_REVISION_MS, `tiempo agotado (${LIMITE_REVISION_MS / 1000} s)`);
    if (!resultado.ok) return { ok: false, error: `${paso}: ${resultado.error}` };

    // La lista ya se leyó: la fecha tiene su propio límite y nunca convierte un aviso en falla.
    let fecha = null;
    const tramite = buscarFechaPara(resultado.tramites);
    if (tramite) {
      paso = 'fecha';
      fecha = await conLimite(intentarFecha(page, tramite, modo), LIMITE_FECHA_MS, 'tiempo agotado')
        .catch((e) => { console.warn(`no se pudo ver la fecha: ${e.message.split('\n')[0]}`); return null; });
    }
    return { ...resultado, fecha };
  } catch (e) {
    return { ok: false, error: `${paso}: ${String(e?.message ?? e).split('\n')[0]}` };
  } finally {
    vencido = true;
    await browser?.close().catch(() => {});
  }
};
