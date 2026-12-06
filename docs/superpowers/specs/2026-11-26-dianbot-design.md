# DianBOT: diseño

Fecha: 2026-11-26. Estado: **aprobado por el usuario** (2026-11-26).

> Este documento se publica en un repositorio público. No debe llevar correos, contraseñas ni otros datos personales. Esos datos van como secretos de GitHub.

## 1. Para qué es

La DIAN abre muy pocas citas para el trámite **"Solicitud de devolución y/o compensación de vehículos eléctricos o híbridos"** (Persona natural → Videoatención → Devoluciones) en Bogotá, y se acaban rápido. Revisar la página a mano no es práctico.

El usuario quiere **un correo apenas aparezca la cita**, para entrar y reservar a mano antes que otros. La reserva la hace él porque exige radicar varios documentos y porque el paso 3 del sitio tiene reCAPTCHA.

**Éxito:** cuando la DIAN abra agenda para ese trámite en Bogotá, llega un correo en pocos minutos.

## 2. Metas, no metas y anti-metas

**Metas**
1. Revisar la página cada 5 minutos en días hábiles de 6:00 a. m. a 6:00 p. m. (hora de Bogotá), sin garantía de puntualidad (ver 5.6).
2. Mandar un correo cuando aparezca el trámite de vehículos eléctricos o híbridos de Bogotá.
3. Mandar un correo de respaldo cuando aparezca **cualquier** trámite en Videoatención → Devoluciones.
4. Si se puede ver sin pasar el CAPTCHA, poner en el correo la fecha y hora más cercanas. Si no se puede, el correo sale igual.
5. No repetir correos: avisar solo cuando un trámite aparece y antes no estaba.
6. Avisar si el bot lleva 1 hora seguida sin poder revisar, y avisar cuando se recupere.
7. Mandar un correo semanal de "sigo activo", para que el usuario note si el bot se detuvo en silencio.
8. Tener un modo prueba que vigile Videoatención → Aduanas → "Orientación general aduanera." (hoy sí existe) y pruebe todo el camino hasta el correo.

**No metas**
- Reservar la cita, llenar formularios o pasar el reCAPTCHA. **Nunca** intentar resolver ni saltar el CAPTCHA.
- Vigilar otras ciudades, otros trámites o varios usuarios.
- Avisar por SMS, WhatsApp, Telegram u otros canales.
- Mandar correo cuando un trámite desaparece.

**Anti-metas** (el bot fracasa aunque "funcione" si…)
- **Se pierde una cita por un falso "no hay".** Es el peor error posible. Si el bot no pudo leer la lista, eso es una **falla**, nunca un "no hay".
- Llena el correo de avisos repetidos o de fallas cada 5 minutos.
- Publica datos personales en el repositorio público.
- Le carga trabajo a la DIAN más allá de una visita normal cada 5 minutos.

## 3. Restricciones

- **Dónde corre:** GitHub Actions, en un repositorio **público** de la cuenta personal `migaregoms` (minutos ilimitados).
- **Reloj de GitHub:** el mínimo es cada 5 minutos. GitHub avisa que el `schedule` se atrasa cuando hay mucha carga, sobre todo al inicio de cada hora, y que puede descartar ejecuciones. Usar minutos desfasados (`2-59/5`).
- **Términos de GitHub:** los runners gratis son para producir, probar, desplegar o publicar el proyecto del repositorio. Un vigilante web está en zona gris y GitHub podría desactivarlo. Si pasa eso, o si la DIAN bloquea las IPs de GitHub, el plan B es una VM gratis en Oracle Cloud o un VPS de 4 a 6 USD/mes. El código debe correr igual fuera de Actions (un comando con variables de entorno).
- **60 días sin actividad:** en repos públicos, GitHub apaga el `schedule` si no hay actividad en 60 días. Se necesita un keepalive.
- **Correo:** Gmail SMTP con contraseña de aplicación. Remitente, destinatario y contraseña van como **secretos de GitHub**. El usuario los crea él mismo y nadie los recibe por chat.
- **Sitio de la DIAN** (verificado el 2026-11-26): es un "WebPlayer" de Ciel Ingeniería (ASP.NET + jQuery). Tarda entre 5 y 20 s en renderizar y a veces no carga. `element.click()` no funciona: hay que hacer clic con el mouse sobre el bounding box. Ver los selectores en la sección 6.
- **Pruebas locales:** con Playwright y WebKit. Dejar al menos 30 a 60 s entre pruebas contra la DIAN y no probar el sitio en bucle.

## 4. Enfoques considerados

| Enfoque | Cómo | A favor | En contra |
|---|---|---|---|
| **A. Navegador automático** ✅ elegido | Playwright abre la página, hace los clics (Natural → Video → Devoluciones) y **lee la respuesta JSON** que el sitio recibe de `ValidadorValidar` | Ya está probado en `exploracion/`. Ve lo mismo que una persona | Más lento (~1 min por revisión). Si cambia el diseño, se rompen los clics |
| B. Petición HTTP directa | Llamar `POST /Player.aspx/ValidadorValidar` sin navegador | Segundos, poca carga | No sabemos si exige estado oculto de sesión (falta investigar). Se rompe con cambios internos invisibles |

**Elegido: A, por el usuario.** Ya está probado, y lo prioritario es no perder un aviso. Más adelante se puede pasar a B.

**Dónde corre:** el usuario eligió GitHub Actions en un repo público. Oracle Cloud y VPS quedan como plan B.

## 5. Cómo funciona

```mermaid
flowchart TD
    C[Reloj cada 5 min] --> R[Revisar DIAN con navegador]
    R -->|leyó la lista| L[Lista de trámites<br/>puede estar vacía]
    R -->|no pudo leer| F[Falla]
    L --> N{¿Trámite nuevo<br/>que antes no estaba?}
    N -->|sí, principal| P[Intentar fecha/hora<br/>máx. 60 s] --> E1[Correo: HAY CITA]
    N -->|sí, otro de Devoluciones| E2[Correo de respaldo]
    N -->|no| G[Guardar estado si cambió]
    E1 --> G
    E2 --> G
    F --> H{¿1 hora seguida fallando<br/>y sin alerta enviada?}
    H -->|sí| E3[Correo: el bot no puede revisar]
    H -->|no| G
    E3 --> G
```

### 5.1 Revisión (una corrida)

1. Abrir `https://agendamiento.dian.gov.co/` y esperar con paciencia (hasta ~90 s).
2. Clic en Inicio, luego en Persona Natural, luego en Videoatención y por último en la categoría (`"Devoluciones."`, o `"Aduanas."` en modo prueba).
3. Interceptar la respuesta de `POST /Player.aspx/ValidadorValidar` cuya petición sea `manejadorEncontroColas`:
   - Si el campo `d` (JSON dentro de JSON) trae `Encontrado = true`, la lista es `ObjetosEncontrados[0]` con `{IdEspecialidad, Nombre}`.
   - Si responde `manejadorNoEncontroColas`, la lista está **vacía** y la revisión fue exitosa.
   - Si la petición no corresponde a la categoría esperada (Devoluciones = 13), es una **falla**.
   - Cualquier otra cosa es **falla**: tiempo agotado, la página no cargó, falta un selector, JSON raro o una respuesta desconocida.
4. Si el primer intento falla, esperar ~45 s y reintentar **una sola vez**. Si vuelve a fallar, la corrida queda como falla.

La señal es la respuesta interceptada, no el texto de la pantalla. El modal *"No se encontraron especialidades…"* solo sirve de apoyo.

### 5.2 Clasificar trámites

Comparar los nombres normalizados: sin tildes, en minúsculas, con espacios colapsados y sin punto final.

- **Principal:** el nombre habla de vehículos eléctricos o híbridos **y**, además, nombra Bogotá o no nombra ninguna de las ciudades conocidas (Bogotá, Bucaramanga, Cali, Manizales, Medellín). Si el nombre no dice ciudad, se trata como principal para no perder el aviso.
- **Respaldo:** cualquier otro trámite que aparezca en Videoatención → Devoluciones.

El nombre exacto del trámite no se conoce porque hoy no aparece. Por eso la regla debe ser tolerante, y el aviso de respaldo cubre cualquier nombre que no coincida.

**Modo prueba:** el principal es "Orientación general aduanera." dentro de Aduanas.

### 5.3 Fecha y hora (mejor esfuerzo)

Si apareció un trámite principal, en la misma página: seleccionarlo en el `<select>` de `[nombrecontrol="Servicios"]`, pulsar Siguiente, elegir Bogotá si el paso 2 lo pide e interceptar las respuestas de `ValidadorValidar` con fechas y horas. **Límite total: 60 s.** Si algo falla, el correo sale sin fecha, con el texto "no se pudo ver la fecha, entra ya".

**No está verificado** que el paso 2 se vea sin CAPTCHA. En la exploración, la pantalla no avanzó después de elegir el trámite de Aduanas y pulsar Siguiente. La primera tarea del plan es investigarlo con Aduanas. Si resulta que hace falta el CAPTCHA, esta parte se omite.

### 5.4 Estado y correos sin repetir

El estado es un archivo JSON del repositorio (p. ej. `estado/estado.json`):

- `tramites_vistos`: nombres de la última revisión **exitosa**
- `fallando_desde`: hora de la primera falla seguida, o vacío
- `alerta_falla_enviada`: sí/no
- `ultimo_latido`: hora del último correo semanal

Reglas:
- Revisión exitosa: cada nombre que esté ahora y no estuviera en `tramites_vistos` genera aviso. El principal tiene prioridad: si hay principal y respaldo nuevos a la vez, sale **un solo correo** que los menciona todos. Si un trámite desaparece y vuelve, se avisa de nuevo.
- Revisión exitosa con `alerta_falla_enviada = sí`: mandar correo "el bot volvió a funcionar" y limpiar la falla.
- Falla: si `fallando_desde` está vacío, poner la hora actual. Si ya pasó **1 hora** y no se ha alertado, mandar alerta y marcar `alerta_falla_enviada`. La lista vista **no se toca** en una falla. Si `fallando_desde` es de otro día y aún no se alertó, se cuenta desde la hora actual: de noche y en fines de semana no hay revisiones (5.6), así que una falla suelta al cierre no debe dar alerta al abrir.
- **Si falla el envío de un correo**, el estado no se guarda (así la próxima corrida reintenta) y el job termina **en error**, para que GitHub mande su propia notificación.
- **Commit solo cuando el estado cambia.** No hacer un commit por corrida: una caída produce como mucho 3 commits (empieza, alerta y se recupera).
- Las fallas de la DIAN **no** marcan el job como fallido. Si lo hicieran, GitHub mandaría un correo cada 5 minutos.
- El modo prueba **no lee ni escribe** el estado real y siempre manda correo con lo que encontró.

### 5.5 Correos

Asunto en español y fácil de reconocer en el celular:

| Caso | Asunto (orientativo) |
|---|---|
| Principal | `DIAN: HAY CITA devolución vehículo eléctrico/híbrido (Bogotá)` |
| Respaldo | `DIAN: apareció un trámite en Videoatención → Devoluciones` |
| Falla | `DianBOT: no puedo revisar la DIAN desde hace 1 hora` |
| Recuperación | `DianBOT: volví a revisar con normalidad` |
| Semanal | `DianBOT: sigo activo` |
| Prueba | prefijo `[PRUEBA]` |

El cuerpo lleva: nombres de trámites nuevos; fecha y hora si se obtuvo; enlace a `https://agendamiento.dian.gov.co/`; pasos (Persona natural → Videoatención → Devoluciones → trámite); hora de detección **en hora de Bogotá**. En fallas, el último error resumido y el enlace a la corrida de Actions.

### 5.6 Reloj, latido y keepalive

- **Horario (decidido por el usuario el 2026-12-06):** solo días hábiles de Colombia, de 6:00 a. m. a 6:00 p. m. (hora de Bogotá), cada 5 minutos. La DIAN no abre citas en fines de semana ni festivos. El 2026-12-02 apareció un trámite de Cali a las 3:12 p. m. y duró 3 minutos.
- Festivos: se calculan (Ley 51 de 1983 y Ley 2578 de 2026, Virgen de Chiquinquirá), sin listas que actualizar cada año. Un paso del workflow, antes de instalar nada (ni siquiera Node), decide si hoy es hábil; si no, la corrida `normal` termina en segundos y solo avisa al vigilante. El código hace la misma revisión en `normal`, así que también la cumple el Plan B sin el workflow. `prueba` y `latido` corren cualquier día.
- El reloj real es cron-job.org (lunes a viernes, 6:00 a 17:55, zona `America/Bogota`), porque el `schedule` de GitHub se salta casi todo. El `schedule` queda de respaldo: `2-57/5 11-22 * * 1-5` (UTC).
- Correo "sigo activo": el primer día hábil de la semana (lunes, o martes si el lunes es festivo) desde las 7:00 a. m. Lo manda la primera revisión normal que cumpla, y además hace de **keepalive**.
- `workflow_dispatch` con una entrada `modo` (`normal` / `prueba`).
- `concurrency` para que dos corridas no se pisen.
- Guardar el estado necesita permiso `contents: write`.

## 6. Datos verificados del sitio (para el que construye)

- Selectores: Inicio `[nombrecontrol="btnSolicitarCita"]`; Persona Natural `img[src*="PersonaNatural"]`; Videoatención `img[src*="Video"]`; categoría con texto exacto y punto final (`"Devoluciones."`, `"Aduanas."`); trámite con `<select>` dentro de `[nombrecontrol="Servicios"]` y `selectOption(IdEspecialidad)`; Siguiente `[nombrecontrol="btnSiguiente"]` visible (mientras falta información aparece `btnSiguienteBlock`).
- Códigos de categoría en Virtual: RUT 7, Aduanas 8, Conferencias 11, **Devoluciones 13**, NAF 15.
- Al 2026-11-26: Devoluciones devuelve 0 trámites (modal); Aduanas devuelve 1 ("Orientación general aduanera.", Id 795).
- Dos scripts propios del sitio fallan por MIME (`nosniff`), también en un navegador real. Es normal.
- Código base de la exploración: `exploracion/probar-tramites-por-categoria.mjs` y `exploracion/lib.mjs`.

## 7. Datos y secretos

| Dónde | Qué |
|---|---|
| Secretos de GitHub | `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `EMAIL_TO` |
| Código / configuración | ciudad `bogota`, categoría, nombre del trámite de prueba |
| **No se sube** (`.gitignore`) | `CLAUDE.md` (tiene correos), `exploracion/`, `node_modules/`, `.env` |

## 8. Decisiones del usuario

- Enfoque A (navegador automático) en GitHub Actions, repositorio público de `migaregoms`.
- Revisión cada 5 minutos; desde el 2026-12-06, solo días hábiles de 6:00 a. m. a 6:00 p. m.
- Solo avisa, no reserva.
- Ciudad: Bogotá. Correos de envío y destino definidos (se guardan como secretos).

## 9. Decisiones del autor (corregibles)

- Alerta de falla por **tiempo** (1 hora seguida) en vez de contar 12 fallas: es casi lo mismo y evita un commit por corrida.
- Correo semanal "sigo activo", que además sirve de keepalive.
- Un solo reintento por corrida, a los ~45 s.
- Sin correo cuando un trámite desaparece.
- Nombre del repo: `dianbot`.

## 10. Lo que decide el que construye

- Estructura de archivos, nombres de funciones y librerías (p. ej. `nodemailer` para SMTP).
- Navegador en Actions: WebKit para igualar las pruebas locales, salvo que haya una buena razón para Chromium. Dejarlo configurable.
- Regla exacta de coincidencia del nombre, respetando la intención de 5.2.
- Cómo se hace el keepalive. Hay que **verificar** que un commit hecho por el bot cuente como actividad. Si no es seguro, llamar además a la API que reactiva el workflow.
- Tiempos de espera y presupuesto por corrida. La corrida debe terminar bien antes de la siguiente, con timeout del job de ~8 min.
- Pruebas unitarias sin navegador (normalización, clasificación, transiciones de estado, decisión de correos), con respuestas JSON de ejemplo.
- Un modo local que imprima el correo en vez de enviarlo.
- README en español, sin datos personales.

## 11. Hallazgos (2026-11-27, Tarea 1)

Hubo 11 visitas a la DIAN, con 60 s o más entre una y otra. Los fixtures quedaron en `test/fixtures/` y los tokens cifrados se cambiaron por `"X"`.

**(a) Código de categoría en la petición.** La petición de `manejadorEncontroColas` termina el arreglo `respuestaBase.ObjetosEncontrados` con `…,"Nombre","<tipoCliente>","<categoría>","<tipoEspecialidad>"]`. Ejemplos: Devoluciones `"Nombre","1","13","2"]`, Aduanas `"Nombre","1","8","2"]`. Para sacar el código se usa la regex `/"Nombre","\d+","(\d+)","\d+"\]/`, y el código queda en el grupo 1.

**(b) Respuesta vacía.** `{"d":"{\"Fuente\":null,\"Encontrado\":false,\"DetalleAdicional\":\"manejadorNoEncontroColas\",\"ObjetosEncontrados\":null,…,\"TotalObjetosEncontrados\":0}"}`. Con trámites, `DetalleAdicional` es `manejadorEncontroColas`, `Encontrado` es `true` y `ObjetosEncontrados[0]` es una lista de `{IdEspecialidad: número, CodigoEspecialidad, Nombre, Requisitos (HTML largo)}`. **El nombre puede traer un espacio al inicio**: `" Orientación general aduanera."`.

**(c) Paso 2: se ve sin CAPTCHA, pero solo con fechas.**
- **Por qué no avanzaba antes:** el botón Siguiente quedaba fuera de la pantalla (y = 1749 con un viewport de 1600) y el clic caía en el vacío. Hay que hacer `scrollIntoViewIfNeeded()` antes de `clickBox`.
- **Flujo:** se elige el trámite con `selectOption`, se hace scroll y se pulsa `btnSiguiente`. El sitio llama a `ValidadorValidar` con `manejadorEncontroFechas`, y la respuesta trae `Encontrado: true` y `ObjetosEncontrados[0]`, una lista de fechas ISO disponibles. Ejemplo para Aduanas: `["2026-12-01T00:00:00Z","2026-12-07T00:00:00Z",…]`. Los elementos 1 y 2 son parámetros (días mínimos 0, máximos 31).
- **Las fechas son días, no horas.** El correo puede decir "fechas con cupo: 1 dic, 7 dic…". En Videoatención no aparece selector de ciudad ni de sede.
- **Horas:** después de elegir un día en el calendario (Kendo, `#calendar td[role=gridcell] a.k-link` con `data-value="2026/11/1"`, donde **el mes empieza en 0**: 2026/11/1 es el 1 de diciembre), el sitio se quedó en "Cargando" y no hubo llamada útil en 25 s. **Las horas no se verificaron.**
- **Inestabilidad:** las dos últimas visitas se quedaron en "Cargando" desde el primer clic, sin que llegara `manejadorEncontroTiposCliente`. Puede ser lentitud del sitio o un límite por visitas seguidas. Esto confirma la regla de tratar como falla cuando no llega una respuesta.

**Decisión para la Tarea 8:** `intentarFecha` llega hasta `manejadorEncontroFechas` y devuelve las fechas con cupo (hasta 3) en texto legible. No elige día ni hora. Así se queda en el paso 2, más lejos del CAPTCHA, y hace menos clics.
