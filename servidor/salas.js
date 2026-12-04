// salas del servidor (persona 1): crear, unirse, configurar, iniciar y salir.
// es el unico archivo que escucha los mensajes de Socket.IO. lo de la partida se lo
// pasa a partida.js y la reconexion a reconexion.js. ningun mensaje tumba el servidor:
// los errores siempre vuelven en la respuesta como { ok: false, error }.

import { randomInt, randomUUID } from 'node:crypto';
import { CANTIDAD_JUGADORES } from '../js/config.js';
import { aplicarEspecial, aplicarIntencion, detenerPartida, iniciarPartida } from './partida.js';
import { reconectar } from './reconexion.js';

/** @typedef {import('socket.io').Server} Servidor */
/** @typedef {import('socket.io').Socket} Socket */

/**
 * @typedef {object} JugadorSala
 * @property {number} id El mismo id que tiene en el estado de la partida.
 * @property {string} nombre
 * @property {string} token Secreto para reconectar, solo lo tiene su navegador.
 * @property {string} socketId Conexión actual del jugador.
 * @property {boolean} conectado
 */

/**
 * @typedef {object} Sala
 * @property {string} codigo
 * @property {number} anfitrionId
 * @property {JugadorSala[]} jugadores
 * @property {{ bots: number }} config
 * @property {'espera'|'jugando'} fase
 * @property {import('../js/estado.js').EstadoJuego|null} estado
 * @property {ReturnType<typeof setInterval>|null} intervalo
 * @property {object[]|null} resultados Clasificación de la última partida.
 * @property {number} siguienteId Id del próximo que entre, así no se repiten.
 * @property {ReturnType<typeof setTimeout>|null} esperaAnfitrion Timeout que le guarda el
 *   cargo al anfitrión desconectado, null si no hay ninguno corriendo.
 */

/** @typedef {{ ok: boolean, error?: string } & Record<string, unknown>} Respuesta */

/** Letras del código de sala, sin 0/O ni 1/I para que no se confundan al dictarlo. */
const LETRAS_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** Largo del código de sala. */
const LARGO_CODIGO = 4;
/** Largo del nombre, igual que el input de index.html. */
const NOMBRE = { minimo: 3, maximo: 16 };
/** Jugadores (humanos y bots) que caben en una sala. */
const MAXIMO_JUGADORES = CANTIDAD_JUGADORES;
/** Humanos conectados que hacen falta para iniciar. */
const MINIMO_PARA_INICIAR = 2;
/** Bots de una sala nueva. */
const BOTS_POR_DEFECTO = 2;
/**
 * Milisegundos que se le guarda el cargo al anfitrión si se desconecta. Al cambiar de
 * página (de la sala al juego y de vuelta) se desconecta un momento y no debe perderlo.
 */
const ESPERA_ANFITRION = 5000;

/** Salas abiertas, por código. */
const salas = new Map();

/**
 * Mensajes que manda el cliente y quién los atiende. Todos reciben (io, socket, datos)
 * y devuelven la respuesta.
 * @type {Record<string, (io: Servidor, socket: Socket, datos: object) => Respuesta>}
 */
const MENSAJES = {
  'crear-sala': crearSala,
  unirse,
  reconectar: volverASala,
  configurar,
  iniciar,
  intencion: mandarIntencion,
  especial: mandarEspecial,
  salir,
};

/**
 * Respuesta de error con un código de la tabla de mensajes.
 * @param {string} error Código del error.
 * @returns {Respuesta} { ok: false, error }.
 */
function fallo(error) {
  return { ok: false, error };
}

/**
 * Código de 4 letras que no tenga otra sala.
 * @returns {string} Código nuevo.
 */
function crearCodigo() {
  const alAzar = () => Array.from({ length: LARGO_CODIGO }, () => LETRAS_CODIGO[randomInt(LETRAS_CODIGO.length)]).join('');
  let codigo = alAzar();
  while (salas.has(codigo)) codigo = alAzar();
  return codigo;
}

/**
 * Nombre sin espacios a los lados, o null si no es texto o no tiene el largo.
 * @param {unknown} nombre Lo que mandó el cliente.
 * @returns {string|null} Nombre válido.
 */
function limpiarNombre(nombre) {
  if (typeof nombre !== 'string') return null;
  const limpio = nombre.trim();
  return limpio.length >= NOMBRE.minimo && limpio.length <= NOMBRE.maximo ? limpio : null;
}

/**
 * Busca la sala por código, sin importar mayúsculas ni espacios.
 * @param {unknown} codigo Lo que mandó el cliente.
 * @returns {Sala|undefined} La sala, si existe.
 */
function buscarSala(codigo) {
  return typeof codigo === 'string' ? salas.get(codigo.trim().toUpperCase()) : undefined;
}

/**
 * Sala y jugador de este socket. Si el jugador ya se reconectó con otro socket,
 * este ya no cuenta (por ejemplo, una pestaña vieja).
 * @param {Socket} socket Conexión que mandó el mensaje.
 * @returns {{ sala: Sala, jugador: JugadorSala }|null} Dónde está, o null.
 */
function buscarJugador(socket) {
  const sala = salas.get(socket.data.codigo);
  const jugador = sala?.jugadores.find((candidato) => candidato.id === socket.data.jugadorId);
  return jugador?.socketId === socket.id ? { sala, jugador } : null;
}

/**
 * La sala del socket, solo si es el anfitrión.
 * @param {Socket} socket Conexión que mandó el mensaje.
 * @returns {Sala|null} Su sala, o null si no es anfitrión.
 */
function salaDelAnfitrion(socket) {
  const actual = buscarJugador(socket);
  return actual && actual.sala.anfitrionId === actual.jugador.id ? actual.sala : null;
}

/**
 * Lo que todos pueden ver de la sala. Nunca lleva los tokens.
 * @param {Sala} sala Sala a mandar.
 * @returns {object} Datos del mensaje 'sala'.
 */
function datosPublicos(sala) {
  return {
    codigo: sala.codigo,
    anfitrionId: sala.anfitrionId,
    jugadores: sala.jugadores.map(({ id, nombre, conectado }) => ({ id, nombre, conectado })),
    config: { ...sala.config },
    fase: sala.fase,
    resultados: sala.resultados,
  };
}

/**
 * Le manda a todos los de la sala cómo quedó.
 * @param {Servidor} io Servidor de Socket.IO.
 * @param {Sala} sala Sala que cambió.
 */
function avisarSala(io, sala) {
  io.to(sala.codigo).emit('sala', datosPublicos(sala));
}

/**
 * Bots que todavía caben con los humanos que hay.
 * @param {Sala} sala Sala a revisar.
 * @returns {number} Máximo de bots.
 */
function maximoBots(sala) {
  return MAXIMO_JUGADORES - sala.jugadores.length;
}

/**
 * Si el anfitrión se fue o se desconectó, el cargo pasa al primero conectado, así
 * la sala nunca se queda sin nadie que pueda iniciar. Si nadie está conectado, no cambia.
 * @param {Sala} sala Sala a revisar (con al menos un jugador).
 */
function revisarAnfitrion(sala) {
  const anfitrion = sala.jugadores.find((jugador) => jugador.id === sala.anfitrionId);
  if (anfitrion?.conectado) return;
  const siguiente = sala.jugadores.find((jugador) => jugador.conectado) ?? anfitrion ?? sala.jugadores[0];
  sala.anfitrionId = siguiente.id;
}

/**
 * El anfitrión se desconectó: si no vuelve en ESPERA_ANFITRION, el cargo pasa a otro.
 * Si se vuelve a desconectar, la espera empieza de nuevo.
 * @param {Servidor} io Servidor de Socket.IO.
 * @param {Sala} sala Sala del anfitrión.
 */
function esperarAnfitrion(io, sala) {
  clearTimeout(sala.esperaAnfitrion);
  sala.esperaAnfitrion = setTimeout(() => sinTumbar('espera-anfitrion', () => {
    sala.esperaAnfitrion = null;
    if (salas.get(sala.codigo) !== sala) return;
    const antes = sala.anfitrionId;
    revisarAnfitrion(sala);
    if (sala.anfitrionId !== antes) avisarSala(io, sala);
  }), ESPERA_ANFITRION);
}

/**
 * Mete al jugador en la sala y en el canal de Socket.IO.
 * @param {Sala} sala Sala a la que entra.
 * @param {Socket} socket Su conexión.
 * @param {string} nombre Nombre ya validado.
 * @returns {JugadorSala} Jugador nuevo, con su token.
 */
function agregarJugador(sala, socket, nombre) {
  const jugador = { id: sala.siguienteId, nombre, token: randomUUID(), socketId: socket.id, conectado: true };
  sala.siguienteId++;
  sala.jugadores.push(jugador);
  sala.config.bots = Math.min(sala.config.bots, maximoBots(sala));
  socket.join(sala.codigo);
  socket.data = { codigo: sala.codigo, jugadorId: jugador.id };
  return jugador;
}

/**
 * Mensaje 'crear-sala': sala nueva con el que la crea como anfitrión.
 * @param {Servidor} io Servidor de Socket.IO.
 * @param {Socket} socket Conexión que lo mandó.
 * @param {{ nombre?: unknown }} datos Nombre del jugador.
 * @returns {Respuesta} { codigo, token, jugadorId }.
 */
function crearSala(io, socket, datos) {
  const nombre = limpiarNombre(datos.nombre);
  if (!nombre || buscarJugador(socket)) return fallo('jugada-invalida');
  const sala = {
    codigo: crearCodigo(), anfitrionId: 0, jugadores: [], config: { bots: BOTS_POR_DEFECTO },
    fase: 'espera', estado: null, intervalo: null, resultados: null, siguienteId: 0,
    esperaAnfitrion: null,
  };
  salas.set(sala.codigo, sala);
  const jugador = agregarJugador(sala, socket, nombre);
  avisarSala(io, sala);
  return { ok: true, codigo: sala.codigo, token: jugador.token, jugadorId: jugador.id };
}

/**
 * Mensaje 'unirse': entra a una sala que está esperando y tiene lugar.
 * @param {Servidor} io Servidor de Socket.IO.
 * @param {Socket} socket Conexión que lo mandó.
 * @param {{ codigo?: unknown, nombre?: unknown }} datos Código de la sala y nombre.
 * @returns {Respuesta} { token, jugadorId }.
 */
function unirse(io, socket, datos) {
  const nombre = limpiarNombre(datos.nombre);
  if (!nombre || buscarJugador(socket)) return fallo('jugada-invalida');
  const sala = buscarSala(datos.codigo);
  if (!sala) return fallo('sala-inexistente');
  if (sala.fase !== 'espera') return fallo('partida-en-curso');
  if (sala.jugadores.length >= MAXIMO_JUGADORES) return fallo('sala-llena');
  const jugador = agregarJugador(sala, socket, nombre);
  // si el anfitrion solo esta cambiando de pagina, se le respeta el cargo
  if (!sala.esperaAnfitrion) revisarAnfitrion(sala);
  avisarSala(io, sala);
  return { ok: true, token: jugador.token, jugadorId: jugador.id };
}

/**
 * Mensaje 'reconectar': revisa que la sala exista y le pasa el resto a reconexion.js.
 * @param {Servidor} io Servidor de Socket.IO.
 * @param {Socket} socket Conexión nueva.
 * @param {{ codigo?: unknown, token?: unknown }} datos Código de la sala y token.
 * @returns {Respuesta} { jugadorId, fase }.
 */
function volverASala(io, socket, datos) {
  const sala = buscarSala(datos.codigo);
  if (!sala) return fallo('sala-inexistente');
  if (buscarJugador(socket)) return fallo('jugada-invalida');
  const respuesta = reconectar(sala, socket, datos.token);
  if (respuesta.ok) avisarSala(io, sala);
  return respuesta;
}

/**
 * Mensaje 'configurar': el anfitrión elige cuántos bots, mientras esperan.
 * @param {Servidor} io Servidor de Socket.IO.
 * @param {Socket} socket Conexión que lo mandó.
 * @param {{ bots?: unknown }} datos Cantidad de bots.
 * @returns {Respuesta} { ok: true } si quedó.
 */
function configurar(io, socket, datos) {
  const sala = salaDelAnfitrion(socket);
  if (!sala) return fallo('no-autorizado');
  const { bots } = datos;
  const valido = Number.isInteger(bots) && bots >= 0 && bots <= maximoBots(sala);
  if (!valido || sala.fase !== 'espera') return fallo('jugada-invalida');
  sala.config.bots = bots;
  avisarSala(io, sala);
  return { ok: true };
}

/**
 * Mensaje 'iniciar': el anfitrión arranca la partida si hay al menos 2 conectados.
 * @param {Servidor} io Servidor de Socket.IO.
 * @param {Socket} socket Conexión que lo mandó.
 * @returns {Respuesta} { ok: true } si arrancó.
 */
function iniciar(io, socket) {
  const sala = salaDelAnfitrion(socket);
  if (!sala) return fallo('no-autorizado');
  const conectados = sala.jugadores.filter((jugador) => jugador.conectado).length;
  if (sala.fase !== 'espera' || conectados < MINIMO_PARA_INICIAR) return fallo('jugada-invalida');
  const emitir = (evento, datos) => io.to(sala.codigo).emit(evento, datos);
  iniciarPartida(sala, emitir, () => avisarSala(io, sala));
  avisarSala(io, sala);
  return { ok: true };
}

/**
 * Mensaje 'intencion': se la pasa a partida.js, que valida dx y dy.
 * @param {Servidor} io Servidor de Socket.IO.
 * @param {Socket} socket Conexión que lo mandó.
 * @param {object} datos { dx, dy } sin validar.
 * @returns {Respuesta} Lo que diga partida.js.
 */
function mandarIntencion(io, socket, datos) {
  const actual = buscarJugador(socket);
  if (!actual) return fallo('no-autorizado');
  if (actual.sala.fase !== 'jugando') return fallo('jugada-invalida');
  return aplicarIntencion(actual.sala, actual.jugador.id, datos);
}

/**
 * Mensaje 'especial': se lo pasa a partida.js.
 * @param {Servidor} io Servidor de Socket.IO.
 * @param {Socket} socket Conexión que lo mandó.
 * @returns {Respuesta} Lo que diga partida.js.
 */
function mandarEspecial(io, socket) {
  const actual = buscarJugador(socket);
  if (!actual) return fallo('no-autorizado');
  if (actual.sala.fase !== 'jugando') return fallo('jugada-invalida');
  return aplicarEspecial(actual.sala, actual.jugador.id);
}

/**
 * Si el jugador está jugando, su Digimon se queda quieto.
 * @param {Sala} sala Sala del jugador.
 * @param {number} jugadorId Id del jugador.
 */
function quedarseQuieto(sala, jugadorId) {
  if (sala.fase === 'jugando') aplicarIntencion(sala, jugadorId, { dx: 0, dy: 0 });
}

/**
 * Mensaje 'salir': deja la sala. Si era el anfitrión el cargo pasa a otro y si no
 * queda nadie la sala se cierra.
 * @param {Servidor} io Servidor de Socket.IO.
 * @param {Socket} socket Conexión que lo mandó.
 * @returns {Respuesta} Siempre { ok: true }.
 */
function salir(io, socket) {
  const actual = buscarJugador(socket);
  if (!actual) return { ok: true };
  const { sala, jugador } = actual;
  quedarseQuieto(sala, jugador.id);
  sala.jugadores = sala.jugadores.filter((otro) => otro !== jugador);
  socket.leave(sala.codigo);
  socket.data = {};
  if (sala.jugadores.length === 0) {
    if (sala.fase === 'jugando') detenerPartida(sala);
    salas.delete(sala.codigo);
    return { ok: true };
  }
  revisarAnfitrion(sala);
  avisarSala(io, sala);
  return { ok: true };
}

/**
 * Se cayó la conexión: el jugador conserva su lugar para reconectar, pero queda
 * como desconectado y quieto. Si era el anfitrión y no vuelve pronto, el cargo pasa
 * a otro conectado.
 * @param {Servidor} io Servidor de Socket.IO.
 * @param {Socket} socket Conexión que se cayó.
 */
function desconectar(io, socket) {
  const actual = buscarJugador(socket);
  if (!actual) return;
  actual.jugador.conectado = false;
  quedarseQuieto(actual.sala, actual.jugador.id);
  if (actual.sala.anfitrionId === actual.jugador.id) esperarAnfitrion(io, actual.sala);
  avisarSala(io, actual.sala);
}

/**
 * Corre lo que atiende un mensaje y, si algo truena, lo anota en la consola en vez
 * de tumbar el servidor.
 * @param {string} mensaje Nombre del mensaje, para el log.
 * @param {() => Respuesta|void} atender Lo que hay que correr.
 * @returns {Respuesta|void} Lo que devolvió, o un error si tronó.
 */
function sinTumbar(mensaje, atender) {
  try {
    return atender();
  } catch (error) {
    console.error(`Error atendiendo "${mensaje}":`, error);
    return fallo('jugada-invalida');
  }
}

/**
 * Escucha un mensaje y siempre responde. Acepta que el cliente no mande datos o
 * no mande función de respuesta.
 * @param {Servidor} io Servidor de Socket.IO.
 * @param {Socket} socket Conexión del cliente.
 * @param {string} mensaje Nombre del mensaje.
 */
function escuchar(io, socket, mensaje) {
  socket.on(mensaje, (...argumentos) => {
    const responder = typeof argumentos.at(-1) === 'function' ? argumentos.pop() : () => {};
    const datos = typeof argumentos[0] === 'object' && argumentos[0] !== null ? argumentos[0] : {};
    responder(sinTumbar(mensaje, () => MENSAJES[mensaje](io, socket, datos)));
  });
}

/**
 * Conecta las salas al servidor de Socket.IO: cada cliente nuevo puede mandar
 * los mensajes de la tabla.
 * @param {Servidor} io Servidor de Socket.IO.
 */
export function escucharSalas(io) {
  io.on('connection', (socket) => {
    for (const mensaje of Object.keys(MENSAJES)) escuchar(io, socket, mensaje);
    socket.on('disconnect', () => sinTumbar('disconnect', () => desconectar(io, socket)));
  });
}
