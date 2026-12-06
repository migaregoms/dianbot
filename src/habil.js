// Uso: node src/habil.js — deja habil=true|false (hoy, en Bogotá) en GITHUB_OUTPUT. Corre antes de npm ci: no usa dependencias.
import { appendFileSync } from 'node:fs';
import { esDiaHabil } from './calendario.js';

const habil = esDiaHabil(new Date());
console.log(habil ? 'día hábil: reviso la DIAN' : 'hoy no es día hábil en Colombia: no reviso la DIAN');
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `habil=${habil}\n`);
