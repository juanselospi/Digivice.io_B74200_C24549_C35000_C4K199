// conexion con el servidor y reconexion del lado del cliente (persona 3).
// lo usan lobby.html y juego.html: cada vez que socket.io se conecta (al cargar y despues
// de cada corte de red) hay que volver a mandar 'reconectar', porque el socket nuevo
// tiene otro id y el servidor no lo reconoce hasta que manda el token.

import { io } from '/socket.io/socket.io.esm.min.js';
import { borrarSesion, guardarSesion, leerSesion } from './sesion.js';

/** @typedef {import('./sesion.js').Sesion} Sesion */
/** @typedef {{ ok: boolean, error?: string } & Record<string, unknown>} Respuesta */

/** Milisegundos que se espera la respuesta del servidor antes de darla por perdida. */
const ESPERA_RESPUESTA = 5000;

/** Errores de 'reconectar' que quieren decir que la sesion ya no sirve para nada. */
const SESION_PERDIDA = ['sala-inexistente', 'no-autorizado'];

/**
 * Abre la conexion con el servidor que sirvio la pagina.
 * @returns {import('socket.io-client').Socket} Socket del cliente.
 */
export function conectar() {
  return io();
}

/**
 * Manda un mensaje y espera la respuesta. Si el servidor no contesta a tiempo
 * (se cayo la red a medio camino), responde como error en vez de quedarse esperando.
 * @param {import('socket.io-client').Socket} socket Conexion abierta.
 * @param {string} mensaje Nombre del mensaje de la tabla.
 * @param {object} [datos] Datos del mensaje.
 * @returns {Promise<Respuesta>} Lo que respondio el servidor.
 */
export async function pedir(socket, mensaje, datos = {}) {
  try {
    return await socket.timeout(ESPERA_RESPUESTA).emitWithAck(mensaje, datos);
  } catch {
    return { ok: false, error: 'sin-respuesta' };
  }
}

/**
 * Vuelve a la sala de la sesion guardada. Si el servidor dice que la sesion ya no
 * existe la borra, asi la pagina sabe que tiene que mandar al jugador al inicio.
 * @param {import('socket.io-client').Socket} socket Conexion recien abierta.
 * @param {Sesion} sesion Sesion de esta pestaña.
 * @returns {Promise<Respuesta>} Respuesta de 'reconectar' ({ jugadorId, fase }).
 */
async function volverASala(socket, sesion) {
  const respuesta = await pedir(socket, 'reconectar', { codigo: sesion.codigo, token: sesion.token });
  if (respuesta.ok) guardarSesion({ ...sesion, jugadorId: respuesta.jugadorId });
  else if (SESION_PERDIDA.includes(respuesta.error)) borrarSesion();
  return respuesta;
}

/**
 * Mantiene al jugador en su sala: reconecta al cargar y despues de cada corte.
 * @param {import('socket.io-client').Socket} socket Conexion abierta con conectar().
 * @param {(respuesta: Respuesta) => void} alVolver Se llama con la respuesta cada vez que vuelve.
 * @param {(error: string) => void} alPerderla Se llama si no hay sesion o el servidor la rechaza.
 */
export function mantenerSesion(socket, alVolver, alPerderla) {
  socket.on('connect', async () => {
    const sesion = leerSesion();
    if (!sesion) return alPerderla('sin-sesion');
    const respuesta = await volverASala(socket, sesion);
    if (respuesta.ok) alVolver(respuesta);
    else if (SESION_PERDIDA.includes(respuesta.error)) alPerderla(respuesta.error);
  });
}
