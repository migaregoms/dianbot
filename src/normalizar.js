// Sin tildes ni mayúsculas, espacios colapsados y sin punto final, para comparar nombres de trámites.
export const normalizar = (texto) =>
  texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim().replace(/\.+$/, '');
