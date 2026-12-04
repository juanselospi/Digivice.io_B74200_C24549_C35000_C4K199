// reconexion de un jugador que se cayo o recargo la pagina (persona 3).
// el token lo crea salas.js al crear o unirse y solo lo tiene el navegador del jugador
// (en sessionStorage). con ese token recupera su lugar: mismo id, mismo digimon.
// el lugar no se guarda para siempre: si no vuelve en TIEMPO_PARA_VOLVER sale de la sala,
// asi no quedan jugadores fantasma ocupando cupo ni salas vacias en memoria.

import { timingSafeEqual } from 'node:crypto';

/** @typedef {import('./salas.js').Sala} Sala */
/** @typedef {import('./salas.js').JugadorSala} JugadorSala */
/** @typedef {import('socket.io').Socket} Socket */

/**
 * Milisegundos que se le guarda el lugar a quien se desconecta. Cambiar de pagina
 * (de la sala al juego) dura menos de un segundo, esto es para cortes de red.
 */
const TIEMPO_PARA_VOLVER = 30000;

/**
 * Compara dos tokens sin cortar en la primera letra distinta, asi no se puede
 * adivinar un token midiendo cuanto tarda la respuesta.
 * @param {string} token Lo que mando el cliente.
 * @param {string} guardado Token del jugador.
 * @returns {boolean} Si son iguales.
 */
function mismoToken(token, guardado) {
  const uno = Buffer.from(token);
  const otro = Buffer.from(guardado);
  return uno.length === otro.length && timingSafeEqual(uno, otro);
}

/**
 * Jugador de la sala con ese token. Si no es texto, de una vez no hay nadie.
 * @param {Sala} sala Sala donde buscar.
 * @param {unknown} token Lo que mando el cliente.
 * @returns {JugadorSala|undefined} El jugador, si el token es de alguien.
 */
function buscarPorToken(sala, token) {
  if (typeof token !== 'string') return undefined;
  return sala.jugadores.find((jugador) => mismoToken(token, jugador.token));
}

/**
 * Si el jugador tenia otra conexion abierta (una pestaña duplicada, o la vieja que
 * todavia no se cae), la saca de la sala para que no siga recibiendo el estado.
 * salas.js ya no la cuenta porque el socketId cambia, esto es para que no estorbe.
 * @param {Socket} socket Conexion nueva.
 * @param {JugadorSala} jugador Jugador que vuelve.
 * @param {string} codigo Codigo de la sala.
 */
function soltarConexionVieja(socket, jugador, codigo) {
  const vieja = socket.nsp.sockets.get(jugador.socketId);
  if (!vieja || vieja === socket) return;
  vieja.leave(codigo);
  vieja.data = {};
}

/**
 * Le devuelve su lugar al jugador del token: socketId nuevo, conectado = true,
 * socket.join(sala.codigo) y socket.data = { codigo, jugadorId }.
 * Si estaba jugando su digimon sigue donde quedo (quieto) y vuelve a moverse
 * apenas el cliente mande la siguiente intencion.
 * @param {Sala} sala Sala a la que quiere volver (salas.js ya revisó que existe).
 * @param {Socket} socket Conexión nueva del jugador.
 * @param {unknown} token Lo que mandó el cliente como token.
 * @returns {{ ok: true, jugadorId: number, fase: string } | { ok: false, error: string }} Respuesta al cliente.
 */
export function reconectar(sala, socket, token) {
  const jugador = buscarPorToken(sala, token);
  if (!jugador) return { ok: false, error: 'no-autorizado' };
  cancelarEspera(jugador);
  soltarConexionVieja(socket, jugador, sala.codigo);
  jugador.socketId = socket.id;
  jugador.conectado = true;
  socket.join(sala.codigo);
  socket.data = { codigo: sala.codigo, jugadorId: jugador.id };
  return { ok: true, jugadorId: jugador.id, fase: sala.fase };
}

/**
 * Deja de esperar al jugador: volvio o ya salio de la sala.
 * @param {JugadorSala} jugador Jugador al que se estaba esperando.
 */
export function cancelarEspera(jugador) {
  clearTimeout(jugador.esperaRegreso);
  jugador.esperaRegreso = null;
}

/**
 * Empieza a contar el tiempo para que vuelva el que se desconecto. Si se acaba y
 * sigue sin volver, llama alVencer para que salas.js lo saque. A media partida no se
 * saca a nadie: se le guarda el lugar hasta que termine y despues se vuelve a contar.
 * @param {Sala} sala Sala del jugador.
 * @param {JugadorSala} jugador Jugador que se desconecto.
 * @param {() => void} alVencer Saca al jugador de la sala.
 */
export function esperarRegreso(sala, jugador, alVencer) {
  cancelarEspera(jugador);
  jugador.esperaRegreso = setTimeout(() => {
    jugador.esperaRegreso = null;
    if (jugador.conectado) return;
    if (sala.fase === 'jugando') esperarRegreso(sala, jugador, alVencer);
    else alVencer();
  }, TIEMPO_PARA_VOLVER);
}
