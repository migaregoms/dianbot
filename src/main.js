// Uso: node src/main.js --modo normal|prueba|latido
// Variables: DRY_RUN=1 (imprime los correos), NAVEGADOR (webkit), ESTADO_PATH (estado/estado.json), DIAN_URL (solo para probar fallas).
import { appendFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { URL_DIAN } from './config.js';
import { revisarDian } from './dian.js';
import { ejecutar } from './ejecutar.js';
import { crearEnviador } from './enviar.js';
import { estadoInicial, guardarEstado, leerEstado } from './estado.js';

const MODOS = ['normal', 'prueba', 'latido'];

const principal = async (env) => {
  let modo;
  try { modo = parseArgs({ options: { modo: { type: 'string' } } }).values.modo; } catch {}
  if (!MODOS.includes(modo)) {
    console.error(`uso: node src/main.js --modo ${MODOS.join('|')}`);
    return 2;
  }
  const enviar = crearEnviador(env);   // antes de visitar la DIAN: un secreto faltante falla aquí
  const rutaEstado = env.ESTADO_PATH || 'estado/estado.json';
  const navegador = env.NAVEGADOR || 'webkit';
  const url = env.DIAN_URL || URL_DIAN;
  const { GITHUB_SERVER_URL: servidor, GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: corrida } = env;
  const r = await ejecutar({
    modo,
    estado: modo === 'prueba' ? estadoInicial() : leerEstado(rutaEstado),
    revisar: (m, o) => revisarDian(m, { ...o, navegador, url }),
    enviar,
    ahora: () => new Date(),
    esperar: (ms) => new Promise((ok) => setTimeout(ok, ms)),
    urlCorrida: servidor && repo && corrida ? `${servidor}/${repo}/actions/runs/${corrida}` : null,
  });
  console.log(r.resumen);
  if (r.guardar) guardarEstado(rutaEstado, r.estado);
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `latido=${r.latido}\n`);
  return r.codigoSalida;
};

principal(process.env).then(
  (codigo) => process.exit(codigo),
  (e) => { console.error(e?.stack ?? e); process.exit(1); },
);
