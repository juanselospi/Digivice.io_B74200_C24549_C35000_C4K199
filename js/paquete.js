// lo que viaja por el socket: el server empaqueta el estado y el cliente lo vuelve a armar.
// los orbes son casi todo el peso, entonces solo van los que cambiaron y cada tanto todos

import { ENVIOS_ORBES_COMPLETOS } from './config.js';

/** @typedef {import('./estado.js').EstadoJuego} EstadoJuego */
/** @typedef {import('./estado.js').Evento} Evento */
/** @typedef {import('./estado.js').Jugador} Jugador */
/** @typedef {import('./estado.js').Orbe} Orbe */
/** @typedef {import('./estado.js').Proyectil} Proyectil */

/**
 * El estado sin lo que solo usa el server o el cliente, con los números redondeados.
 * Trae `orbes` completos o solo `orbesNuevos` y `orbesComidos`.
 * @typedef {object} Paquete
 * @property {EstadoJuego['fase']} fase
 * @property {number} tiempoRestante
 * @property {EstadoJuego['zona']} zona
 * @property {Jugador[]} jugadores Sin la intención.
 * @property {Proyectil[]} proyectiles
 * @property {Evento[]} eventos Los de todos los ticks desde el envío anterior.
 * @property {number|null} ganadorId
 * @property {Orbe[]} [orbes]
 * @property {Orbe[]} [orbesNuevos]
 * @property {number[]} [orbesComidos] Ids.
 */

/**
 * Lo que el server recuerda entre envíos de una sala.
 * @typedef {object} MemoriaEnvio
 * @property {Set<number>} orbesEnviados Ids de los orbes que ya tienen los clientes.
 * @property {number} envios
 */

/**
 * Memoria vacía para una partida nueva, así el primer envío lleva todos los orbes.
 * @returns {MemoriaEnvio} Memoria nueva.
 */
export function crearMemoriaEnvio() {
  return { orbesEnviados: new Set(), envios: 0 };
}

/**
 * Redondea a cierta cantidad de decimales.
 * @param {number} numero Número a redondear.
 * @param {number} decimales Decimales que se dejan.
 * @returns {number} Número redondeado.
 */
function redondear(numero, decimales) {
  const factor = 10 ** decimales;
  return Math.round(numero * factor) / factor;
}

/**
 * @param {Jugador} jugador Jugador del estado.
 * @returns {Jugador} Copia redondeada y sin la intención.
 */
function empaquetarJugador(jugador) {
  const copia = {
    ...jugador,
    x: Math.round(jugador.x),
    y: Math.round(jugador.y),
    hp: redondear(jugador.hp, 1),
    puntajeMaximo: redondear(jugador.puntajeMaximo, 1),
  };
  delete copia.intencion;
  return copia;
}

/**
 * @param {Proyectil} proyectil Proyectil del estado.
 * @returns {Proyectil} Copia redondeada.
 */
function empaquetarProyectil(proyectil) {
  return {
    ...proyectil,
    x: Math.round(proyectil.x),
    y: Math.round(proyectil.y),
    dx: redondear(proyectil.dx, 3),
    dy: redondear(proyectil.dy, 3),
    dano: redondear(proyectil.dano, 1),
  };
}

/**
 * @param {Orbe} orbe Orbe del estado.
 * @returns {Orbe} Copia redondeada.
 */
function empaquetarOrbe(orbe) {
  return { ...orbe, x: Math.round(orbe.x), y: Math.round(orbe.y) };
}

/**
 * Orbes que aparecieron o se comieron desde el último envío. Actualiza la memoria.
 * @param {Orbe[]} orbes Orbes actuales.
 * @param {MemoriaEnvio} memoria Memoria de la sala.
 * @returns {{orbesNuevos: Orbe[], orbesComidos: number[]}} Los cambios.
 */
function cambiosOrbes(orbes, memoria) {
  const actuales = new Set(orbes.map((orbe) => orbe.id));
  const orbesNuevos = orbes.filter((orbe) => !memoria.orbesEnviados.has(orbe.id)).map(empaquetarOrbe);
  const orbesComidos = [...memoria.orbesEnviados].filter((id) => !actuales.has(id));
  memoria.orbesEnviados = actuales;
  return { orbesNuevos, orbesComidos };
}

/**
 * Arma lo que el server le manda a la sala. Cada ENVIOS_ORBES_COMPLETOS van todos
 * los orbes, así si alguien se reconecta no se queda con el mapa incompleto.
 * @param {EstadoJuego} estado Estado de la partida.
 * @param {Evento[]} eventos Eventos juntados desde el envío anterior.
 * @param {MemoriaEnvio} memoria Memoria de la sala, se actualiza.
 * @returns {Paquete} Paquete listo para emit.
 */
export function empaquetarEstado(estado, eventos, memoria) {
  const completo = memoria.envios % ENVIOS_ORBES_COMPLETOS === 0;
  memoria.envios++;
  const paquete = {
    fase: estado.fase,
    tiempoRestante: redondear(estado.tiempoRestante, 2),
    zona: { ...estado.zona, radio: redondear(estado.zona.radio, 1) },
    jugadores: estado.jugadores.map(empaquetarJugador),
    proyectiles: estado.proyectiles.map(empaquetarProyectil),
    eventos,
    ganadorId: estado.ganadorId,
  };
  if (!completo) return { ...paquete, ...cambiosOrbes(estado.orbes, memoria) };
  memoria.orbesEnviados = new Set(estado.orbes.map((orbe) => orbe.id));
  return { ...paquete, orbes: estado.orbes.map(empaquetarOrbe) };
}

/**
 * Arma el estado del cliente con lo que llegó. Si no vienen los orbes completos
 * aplica los cambios a los que ya tenía. Lo que no viaja (jugadorLocalId, entrada)
 * se queda como estaba en el anterior.
 * @param {EstadoJuego|null} anterior Estado que ya tenía el cliente, null si es el primero.
 * @param {Paquete} paquete Lo que mandó el server.
 * @returns {EstadoJuego} Estado para dibujar.
 */
export function desempaquetarEstado(anterior, paquete) {
  const { orbes, orbesNuevos = [], orbesComidos = [], ...resto } = paquete;
  const comidos = new Set(orbesComidos);
  const quedan = (anterior?.orbes ?? []).filter((orbe) => !comidos.has(orbe.id));
  return { ...anterior, ...resto, orbes: orbes ?? [...quedan, ...orbesNuevos] };
}
