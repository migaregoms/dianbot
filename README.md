# DianBOT

Bot personal que revisa cada 5 minutos, en días hábiles de 6:00 a. m. a 6:00 p. m. (hora de Bogotá), el [agendamiento de la DIAN](https://agendamiento.dian.gov.co/) y manda un correo apenas aparece cita para:

**Persona natural → Videoatención → Devoluciones → "Solicitud de devolución y/o compensación de vehículos eléctricos o híbridos" (Bogotá).**

## Qué hace

- Abre la página con un navegador automático (Playwright + WebKit), hace los mismos clics que una persona y lee la lista de trámites que responde el sitio.
- **Correo "HAY CITA"** cuando aparece el trámite de vehículos eléctricos o híbridos de Bogotá. Si se puede ver sin CAPTCHA, el correo trae hasta 3 fechas con cupo.
- **Correo de respaldo** cuando aparece cualquier otro trámite en Videoatención → Devoluciones.
- No repite avisos: avisa cuando un trámite aparece. Si desaparece y vuelve, avisa otra vez.
- Si lleva **1 hora** sin poder revisar, avisa una vez. Cuando vuelve a funcionar, avisa también.
- Solo revisa de lunes a viernes, de 6:00 a. m. a 6:00 p. m. Salta los festivos de Colombia y los calcula solo, incluidos Semana Santa y los que pasan al lunes: la DIAN no abre citas en fines de semana ni festivos.
- El primer día hábil de cada semana, desde las 7:00 a. m., manda un correo **"sigo activo"**. Es el lunes, o el martes si el lunes es festivo.

## Qué no hace

- **No reserva la cita.** Eso se hace a mano, porque hay que radicar documentos.
- **No toca el reCAPTCHA** del paso 3. Solo llega hasta el paso 2 para leer las fechas.
- No vigila otras ciudades ni otros trámites.
- No revisa de noche, en fines de semana ni en festivos.

## Secretos

En GitHub: *Settings → Secrets and variables → Actions*. Los correos y la contraseña van ahí, nunca en el código.

| Secreto | Qué es |
|---|---|
| `GMAIL_USER` | Gmail que envía los avisos |
| `GMAIL_APP_PASSWORD` | Contraseña de aplicación de ese Gmail (16 letras; los espacios se quitan solos) |
| `EMAIL_TO` | Correo que recibe los avisos |
| `PING_URL` | Opcional. Dirección de aviso de un vigilante externo (ver abajo) |

## Reloj externo (cron-job.org)

El reloj de GitHub (`schedule`) se salta la mayoría de las corridas: el 2026-11-28 hizo 1 de unas 130 en 11 horas. Por eso [cron-job.org](https://cron-job.org) (gratis) lanza el workflow cada 5 minutos, de lunes a viernes de 6:00 a. m. a 6:00 p. m., por la API. Si no se le pasa un modo, el workflow corre en `normal`.

1. En GitHub, crea un *fine-grained token* que solo vea este repo y tenga el permiso **Actions: Read and write**.
2. En cron-job.org, crea un trabajo con:
   - Horario personalizado (*Custom*), zona horaria `America/Bogota`: días lunes a viernes, horas 6 a 17 y minutos 0, 5, …, 55. La última llamada es a las 5:55 p. m.
   - URL: `https://api.github.com/repos/<dueño>/<repo>/actions/workflows/vigilar.yml/dispatches`
   - Método: `POST`
   - Cabeceras: `Authorization: Bearer <token>`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`
   - Cuerpo: `{"ref":"main","inputs":{"modo":"normal"}}`
3. Activa los avisos de falla de cron-job.org. Así te enteras si el token vence.

Cuando una corrida tarda más de 5 minutos, GitHub cancela la que espera en la cola. Es normal y no manda correo.

En un festivo entre semana, cron-job.org igual llama: el bot lo detecta en unos segundos, no instala nada ni visita la DIAN, y solo avisa al vigilante.

## Si el bot se detiene

Si GitHub deja de correr el bot, el bot no puede avisar. Para cubrir ese caso, cada revisión real avisa a un vigilante externo gratis ([healthchecks.io](https://healthchecks.io)). Si los avisos dejan de llegar, el vigilante manda un correo.

1. Crea una cuenta gratis en healthchecks.io con el correo que debe recibir la alerta.
2. Crea un *check* de tipo **Cron** con la expresión `*/5 6-17 * * 1-5`, zona horaria `America/Bogota` y **Grace 1 hora**. Así solo espera avisos en el mismo horario del bot y no avisa en falso de noche ni en fines de semana. En los festivos el bot igual le avisa, aunque no revise la DIAN.
3. Copia la dirección de aviso (`https://hc-ping.com/…`) y guárdala como secreto `PING_URL`.

Las pruebas a mano (`prueba`) no avisan al vigilante, para que no tapen un reloj detenido. Si llega la alerta: *Actions → vigilar*. Si dice que el workflow está desactivado, actívalo y corre `normal` a mano.

## Probarlo a mano

*Actions → vigilar → Run workflow → `prueba`*. El modo prueba vigila Videoatención → Aduanas → "Orientación general aduanera.", que hoy sí existe, y siempre manda un correo con asunto `[PRUEBA] …`. No toca el estado.

Los otros modos: `normal` (lo mismo que hace el reloj cada 5 minutos) y `latido` (revisa y manda "sigo activo"). En un día no hábil, `normal` termina en segundos sin revisar; `prueba` y `latido` corren cualquier día.

## Pruebas locales

```bash
npm test                      # pruebas sin navegador
DRY_RUN=1 npm run prueba      # visita real a la DIAN; imprime el correo en vez de enviarlo
```

Variables: `DRY_RUN=1` (no envía), `NAVEGADOR` (`webkit` por defecto o `chromium`), `ESTADO_PATH` (`estado/estado.json` por defecto). No pruebes la DIAN en bucle: deja al menos un minuto entre visitas.

Cada revisión tarda entre 2 y 4 minutos porque el sitio es lento.

## Ojo con el estado

El bot guarda lo que vio en `estado/estado.json` y hace commits ahí cuando cambia. Antes de cambiar código, haz `git pull --rebase`.

Las fallas de la DIAN no marcan la corrida en rojo, para no llenarte de correos de GitHub. Una corrida en rojo significa que no se pudo enviar un correo o que falta un secreto.

## Plan B

Si GitHub desactiva el workflow o la DIAN bloquea a GitHub, el mismo código corre en cualquier máquina con Node 20+ (por ejemplo, una VM gratis de Oracle Cloud):

```bash
npm ci && npx playwright install --with-deps webkit
sudo timedatectl set-timezone America/Bogota   # el crontab usa la hora de la máquina
# en crontab, cada 5 minutos en días de semana de 6:00 a. m. a 6:00 p. m.,
# con GMAIL_USER, GMAIL_APP_PASSWORD y EMAIL_TO en el entorno (los festivos los salta el bot solo):
*/5 6-17 * * 1-5 cd /ruta/dianbot && node src/main.js --modo normal >> dianbot.log 2>&1
```
