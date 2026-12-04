// partida en el server (persona 2): cada sala corre su loop con los pasos de logica
// y le manda el estado a todos. salas.js ya reviso la sala y el anfitrion antes de llamar aca.
// el estado viaja empaquetado, el cliente lo arma con desempaquetarEstado de js/paquete.js

import { DT_MAXIMO, ENVIOS_POR_SEGUNDO, TICKS_POR_SEGUNDO } from '../js/config.js';
import { crearEstadoInicial, crearIntencion } from '../js/estado.js';
import { PASOS_LOGICA } from '../js/logica.js';
import { crearMemoriaEnvio, empaquetarEstado } from '../js/paquete.js';
import { clasificacion } from '../js/partida.js';

/** @typedef {import('./salas.js').Sala} Sala */
/** @typedef {import('./salas.js').Respuesta} Respuesta */
/** @typedef {import('../js/estado.js').EstadoJuego} EstadoJuego */
/** @typedef {import('../js/estado.js').Evento} Evento */
/** @typedef {import('../js/estado.js').Jugador} Jugador */
/** @typedef {(evento: string, datos: unknown) => void} Emitir */

/**
 * Fila de sala.resultados. El primero es el ganador.
 * @typedef {object} Resultado
 * @property {number} id
 * @property {string} nombre
 * @property {number} hp
 * @property {number} puntajeMaximo
 * @property {1|2|3} etapa
 * @property {number} eliminaciones
 * @property {boolean} vivo
 */

const TICKS_POR_ENVIO = Math.round(TICKS_POR_SEGUNDO / ENVIOS_POR_SEGUNDO);

/** @type {Respuesta} */
const OK = { ok: true };
/** @type {Respuesta} */
const JUGADA_INVALIDA = { ok: false, error: 'jugada-invalida' };

/**
 * Busca al jugador en la partida que está corriendo.
 * @param {Sala} sala Sala del jugador.
 * @param {number} jugadorId Id que le dio la sala.
 * @returns {Jugador|undefined} El jugador, o undefined si no hay partida o no está.
 */
function buscarEnPartida(sala, jugadorId) {
  if (sala.fase !== 'jugando') return undefined;
  return sala.estado?.jugadores.find((jugador) => jugador.id === jugadorId);
}

/**
 * @param {unknown} valor Lo que mandó el cliente.
 * @returns {boolean} Si es un número entre -1 y 1.
 */
function esDireccion(valor) {
  return typeof valor === 'number' && Number.isFinite(valor) && Math.abs(valor) <= 1;
}

/**
 * Valida { dx, dy } y lo guarda en la intención del jugador. Si el vector mide más
 * de 1 se achica, así en diagonal no va más rápido.
 * @param {Sala} sala Sala del jugador.
 * @param {number} jugadorId Id del jugador.
 * @param {unknown} datos Lo que mandó el cliente.
 * @returns {Respuesta} { ok: true } o jugada-invalida.
 */
export function aplicarIntencion(sala, jugadorId, datos) {
  const jugador = buscarEnPartida(sala, jugadorId);
  const { dx, dy } = /** @type {{dx?: unknown, dy?: unknown}} */ (datos ?? {});
  if (!jugador || !esDireccion(dx) || !esDireccion(dy)) return JUGADA_INVALIDA;
  const largo = Math.max(1, Math.hypot(dx, dy));
  Object.assign(jugador.intencion, { dx: dx / largo, dy: dy / largo });
  return OK;
}

/**
 * Valida { dx, dy } (hacia donde apunta) y prende el especial para el siguiente tick.
 * La direccion se deja midiendo 1. Sin direccion no sale: no hay autolock.
 * @param {Sala} sala Sala del jugador.
 * @param {number} jugadorId Id del jugador.
 * @param {unknown} datos Lo que mandó el cliente.
 * @returns {Respuesta} { ok: true } o jugada-invalida.
 */
export function aplicarEspecial(sala, jugadorId, datos) {
  const jugador = buscarEnPartida(sala, jugadorId);
  const { dx, dy } = /** @type {{dx?: unknown, dy?: unknown}} */ (datos ?? {});
  if (!jugador || !esDireccion(dx) || !esDireccion(dy)) return JUGADA_INVALIDA;
  const largo = Math.hypot(dx, dy);
  if (largo === 0) return JUGADA_INVALIDA;
  jugador.intencion.especial = { dx: dx / largo, dy: dy / largo };
  return OK;
}

/**
 * Los que se desconectaron o se salieron se quedan quietos hasta que vuelvan.
 * @param {Sala} sala Sala de la partida.
 */
function frenarDesconectados(sala) {
  const conectados = new Set(sala.jugadores.filter((uno) => uno.conectado).map((uno) => uno.id));
  for (const jugador of sala.estado.jugadores) {
    if (!conectados.has(jugador.id)) Object.assign(jugador.intencion, crearIntencion());
  }
}

/**
 * Apaga el especial de todos para que cada mensaje lance uno solo.
 * @param {EstadoJuego} estado Estado de la partida.
 */
function apagarEspeciales(estado) {
  for (const jugador of estado.jugadores) jugador.intencion.especial = null;
}

/**
 * @param {EstadoJuego} estado Estado de la partida ya terminada.
 * @returns {Resultado[]} Clasificación final.
 */
function calcularResultados(estado) {
  return clasificacion(estado).map((jugador) => ({
    id: jugador.id,
    nombre: jugador.nombre,
    hp: Math.round(jugador.hp),
    puntajeMaximo: Math.round(jugador.puntajeMaximo),
    etapa: jugador.etapa,
    eliminaciones: jugador.eliminaciones,
    vivo: jugador.vivo,
  }));
}

/**
 * Para el intervalo y deja la sala en espera.
 * @param {Sala} sala Sala de la partida.
 */
export function detenerPartida(sala) {
  clearInterval(sala.intervalo);
  sala.intervalo = null;
  sala.estado = null;
  sala.fase = 'espera';
}

/**
 * Corre la lógica de un tick.
 * @param {Sala} sala Sala de la partida.
 * @param {number} dt Segundos desde el tick anterior.
 * @returns {Evento[]} Eventos de este tick.
 */
function avanzar(sala, dt) {
  const { estado } = sala;
  estado.eventos = [];
  frenarDesconectados(sala);
  for (const paso of PASOS_LOGICA) paso(estado, dt);
  apagarEspeciales(estado);
  return estado.eventos;
}

/**
 * Arma la función de cada tick. Los eventos se juntan entre envíos para que no se
 * pierda ninguno, y al terminar manda el último estado y deja los resultados.
 * @param {Sala} sala Sala de la partida.
 * @param {Emitir} emitir Le manda un mensaje a toda la sala.
 * @param {() => void} alTerminar Se llama cuando la sala ya volvió a 'espera'.
 * @returns {() => void} Función para el setInterval.
 */
function crearTick(sala, emitir, alTerminar) {
  const memoria = crearMemoriaEnvio();
  let eventos = [];
  let ticks = 0;
  let anterior = performance.now();
  return () => {
    const ahora = performance.now();
    eventos.push(...avanzar(sala, Math.min((ahora - anterior) / 1000, DT_MAXIMO)));
    anterior = ahora;
    ticks++;
    const termino = sala.estado.fase === 'terminada';
    if (ticks % TICKS_POR_ENVIO !== 0 && !termino) return;
    emitir('estado', empaquetarEstado(sala.estado, eventos, memoria));
    eventos = [];
    if (!termino) return;
    sala.resultados = calcularResultados(sala.estado);
    detenerPartida(sala);
    alTerminar();
  };
}

/**
 * Si algo truena en la lógica se cae solo esa partida, no todo el server.
 * @param {Sala} sala Sala de la partida.
 * @param {Emitir} emitir Le manda un mensaje a toda la sala.
 * @param {() => void} alTerminar Se llama cuando la sala ya volvió a 'espera'.
 * @returns {() => void} Tick que no tira excepciones.
 */
function crearTickSeguro(sala, emitir, alTerminar) {
  const tick = crearTick(sala, emitir, alTerminar);
  return () => {
    try {
      tick();
    } catch (error) {
      console.error(`se cayo la partida de la sala ${sala.codigo}:`, error);
      detenerPartida(sala);
      alTerminar();
    }
  };
}

/**
 * Crea sala.estado con todos los de la sala (los desconectados entran quietos),
 * pone la fase en 'jugando' y arranca el intervalo.
 * @param {Sala} sala Sala que empieza a jugar.
 * @param {Emitir} emitir Le manda un mensaje a toda la sala.
 * @param {() => void} alTerminar Se llama cuando la sala ya volvió a 'espera'.
 */
export function iniciarPartida(sala, emitir, alTerminar) {
  const personas = sala.jugadores.map(({ id, nombre }) => ({ id, nombre }));
  sala.estado = crearEstadoInicial(personas);
  sala.fase = 'jugando';
  sala.intervalo = setInterval(crearTickSeguro(sala, emitir, alTerminar), 1000 / TICKS_POR_SEGUNDO);
}
