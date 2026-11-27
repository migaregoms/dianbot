import nodemailer from 'nodemailer';

const SECRETOS = ['GMAIL_USER', 'GMAIL_APP_PASSWORD', 'EMAIL_TO'];

// Gmail muestra la contraseña de aplicación con espacios; se quitan por si se pegó así.
// Los errores nombran los secretos que faltan, nunca sus valores.
export const credenciales = (env) => {
  const faltan = SECRETOS.filter((n) => !env[n]?.trim());
  if (faltan.length) throw new Error(`faltan los secretos: ${faltan.join(', ')}`);
  return { usuario: env.GMAIL_USER.trim(), clave: env.GMAIL_APP_PASSWORD.replace(/\s+/g, ''), destino: env.EMAIL_TO.trim() };
};

/** @returns {(correo: { asunto: string, texto: string }) => Promise<void>} */
export const crearEnviador = (env = process.env) => {
  if (env.DRY_RUN === '1') {
    return async ({ asunto, texto }) => console.log(`--- correo (DRY_RUN) ---\nAsunto: ${asunto}\n\n${texto}`);
  }
  const { usuario, clave, destino } = credenciales(env);
  const transporte = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: usuario, pass: clave } });
  return async ({ asunto, texto }) => {
    await transporte.sendMail({ from: `DianBOT <${usuario}>`, to: destino, subject: asunto, text: texto });
  };
};
