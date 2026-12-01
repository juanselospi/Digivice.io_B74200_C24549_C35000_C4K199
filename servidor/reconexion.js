// reconexion de un jugador que se cayo o recargo la pagina (persona 3).
// PROVISIONAL: la firma es la de docs/entrega-06.md y no se cambia sin avisar.
// el contenido lo reemplaza la persona 3.
/* eslint-disable no-unused-vars -- provisional, se quita al implementarlo */

/** @typedef {import('./salas.js').Sala} Sala */
/** @typedef {import('socket.io').Socket} Socket */

/**
 * Le devuelve su lugar al jugador del token: socketId nuevo, conectado = true,
 * socket.join(sala.codigo) y socket.data = { codigo, jugadorId }.
 * Provisional: siempre responde no-autorizado.
 * @param {Sala} sala Sala a la que quiere volver (salas.js ya revisó que existe).
 * @param {Socket} socket Conexión nueva del jugador.
 * @param {unknown} token Lo que mandó el cliente como token.
 * @returns {{ ok: true, jugadorId: number, fase: string } | { ok: false, error: string }} Respuesta al cliente.
 */
export function reconectar(sala, socket, token) {
  return { ok: false, error: 'no-autorizado' };
}
