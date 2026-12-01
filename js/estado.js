// modelo de estado del juego: un solo objeto con todo lo que define la partida.
// la logica recibe (estado, dt) y solo cambia el estado, la vista solo lo lee y dibuja.

import {
  CANTIDAD_JUGADORES, DURACION_PARTIDA, HP_INICIAL, MAPA, NOMBRES_BOTS,
  RADIO_APARICION, RADIO_ZONA_INICIAL, TIPOS_DATA, TIPO_JUGADOR_LOCAL,
} from './config.js';

/** @typedef {'data'|'vaccine'|'virus'|'free'} TipoData */

/**
 * Lo que un jugador quiere hacer en este cuadro. El local la llena con el teclado
 * o el tap, los bots con su IA.
 * @typedef {object} Intencion
 * @property {number} dx Dirección horizontal, de -1 a 1.
 * @property {number} dy Dirección vertical, de -1 a 1.
 * @property {boolean} especial Si quiere lanzar el ataque especial en este cuadro.
 */

/**
 * @typedef {object} Jugador
 * @property {number} id
 * @property {string} nombre Nickname que sale en el leaderboard.
 * @property {boolean} esBot
 * @property {number} x
 * @property {number} y
 * @property {number} hp Puntos de vida, también es el puntaje.
 * @property {number} puntajeMaximo El HP más alto que tuvo (para el modal de fin).
 * @property {TipoData} tipoEvolucion El único tipo de orbe que llena su barra.
 * @property {1|2|3} etapa
 * @property {number} progresoEvolucion Orbes del tipo correcto en la etapa actual.
 * @property {boolean} vivo
 * @property {number} eliminaciones
 * @property {number|null} eliminadoEn Segundo de la partida en que quedó eliminado.
 * @property {Intencion} intencion
 */

/**
 * @typedef {object} Orbe
 * @property {number} id
 * @property {number} x
 * @property {number} y
 * @property {TipoData} tipo
 */

/**
 * @typedef {object} Proyectil
 * @property {number} id
 * @property {number} duenoId Id del jugador que lo lanzó.
 * @property {number} x
 * @property {number} y
 * @property {number} dx
 * @property {number} dy
 * @property {number} dano
 */

/**
 * @typedef {object} Zona
 * @property {number} x Centro.
 * @property {number} y Centro.
 * @property {number} radio
 */

/**
 * Algo que pasó en este cuadro, para que feedback.js lo convierta en sonido,
 * animación o mensaje. Se borran al empezar el siguiente cuadro.
 * @typedef {object} Evento
 * @property {'recolecto'|'evoluciono'|'golpe'|'especial'|'eliminado'|'fin'} tipo
 * @property {number} [jugadorId] A quién le pasó.
 * @property {number} [otroId] El otro involucrado (quien golpeó, quien eliminó...).
 */

/**
 * @typedef {object} EstadoJuego
 * @property {'jugando'|'terminada'} fase
 * @property {number} tiempoRestante Segundos que faltan.
 * @property {Zona} zona
 * @property {Jugador[]} jugadores
 * @property {Orbe[]} orbes
 * @property {Proyectil[]} proyectiles
 * @property {number|null} jugadorLocalId Id del jugador de este dispositivo, lo pone cada cliente.
 * @property {Intencion} entrada Lo que está tocando el jugador local (teclado/tap).
 * @property {Evento[]} eventos
 * @property {number|null} ganadorId
 * @property {number} siguienteId Contador para dar ids únicos a orbes y proyectiles.
 */

/**
 * Persona que entra a la partida desde la sala.
 * @typedef {object} Humano
 * @property {number} id El mismo jugadorId que le dio la sala.
 * @property {string} nombre
 */

/**
 * Crea una intención quieta, sin moverse ni atacar.
 * @returns {Intencion} Intención en cero.
 */
export function crearIntencion() {
  return { dx: 0, dy: 0, especial: false };
}

/**
 * Calcula dónde aparece un jugador, repartidos en círculo alrededor del centro.
 * @param {number} indice Posición del jugador en la lista.
 * @param {number} total Cuántos jugadores hay.
 * @returns {{x: number, y: number}} Coordenadas de aparición.
 */
function posicionInicial(indice, total) {
  const angulo = (indice / total) * Math.PI * 2;
  return {
    x: MAPA.ancho / 2 + Math.cos(angulo) * RADIO_APARICION,
    y: MAPA.alto / 2 + Math.sin(angulo) * RADIO_APARICION,
  };
}

/**
 * Tipo de evolución según el lugar en la lista. El primero es Vaccine como Agumon.
 * @param {number} indice Posición del jugador en la lista.
 * @returns {TipoData} Tipo de orbe que lo hace evolucionar.
 */
function tipoSegunIndice(indice) {
  return indice === 0 ? TIPO_JUGADOR_LOCAL : TIPOS_DATA[indice % TIPOS_DATA.length];
}

/**
 * Crea un jugador con los valores de inicio.
 * @param {Humano & {esBot: boolean}} datos Id, nombre y si lo controla la compu.
 * @param {number} indice Posición en la lista.
 * @param {number} total Cuántos jugadores hay.
 * @returns {Jugador} Jugador nuevo.
 */
function crearJugador(datos, indice, total) {
  return {
    ...datos,
    tipoEvolucion: tipoSegunIndice(indice),
    ...posicionInicial(indice, total),
    hp: HP_INICIAL,
    puntajeMaximo: HP_INICIAL,
    etapa: 1,
    progresoEvolucion: 0,
    vivo: true,
    eliminaciones: 0,
    eliminadoEn: null,
    intencion: crearIntencion(),
  };
}

/**
 * Crea la lista de jugadores: primero las personas y después los bots, sin pasarse
 * de CANTIDAD_JUGADORES. Los bots usan ids que siguen después del id más alto.
 * @param {Humano[]} humanos Personas de la sala.
 * @param {number} cantidadBots Bots que pidió el anfitrión.
 * @returns {Jugador[]} Todos los jugadores.
 */
function crearJugadores(humanos, cantidadBots) {
  const datos = humanos.map((humano) => ({ id: humano.id, nombre: humano.nombre, esBot: false }));
  const bots = Math.min(cantidadBots, CANTIDAD_JUGADORES - humanos.length);
  const primerIdBot = Math.max(-1, ...humanos.map((humano) => humano.id)) + 1;
  for (let indice = 0; indice < bots; indice++) {
    const nombre = NOMBRES_BOTS[indice % NOMBRES_BOTS.length];
    datos.push({ id: primerIdBot + indice, nombre, esBot: true });
  }
  return datos.map((uno, indice) => crearJugador(uno, indice, datos.length));
}

/**
 * Crea el estado de una partida nueva. Es la única fuente de verdad del juego.
 * @param {Humano[]} humanos Personas que juegan.
 * @param {number} [cantidadBots] Bots que se suman, por defecto los que llenen la partida.
 * @returns {EstadoJuego} Estado inicial.
 */
export function crearEstadoInicial(humanos, cantidadBots = CANTIDAD_JUGADORES - humanos.length) {
  return {
    fase: 'jugando',
    tiempoRestante: DURACION_PARTIDA,
    zona: { x: MAPA.ancho / 2, y: MAPA.alto / 2, radio: RADIO_ZONA_INICIAL },
    jugadores: crearJugadores(humanos, cantidadBots),
    orbes: [],
    proyectiles: [],
    jugadorLocalId: null,
    entrada: crearIntencion(),
    eventos: [],
    ganadorId: null,
    siguienteId: 1,
  };
}

/**
 * Da un id nuevo para un orbe o proyectil.
 * @param {EstadoJuego} estado Estado de la partida.
 * @returns {number} Id que no se ha usado.
 */
export function nuevoId(estado) {
  const id = estado.siguienteId;
  estado.siguienteId++;
  return id;
}

/**
 * Busca el jugador de este dispositivo.
 * @param {EstadoJuego} estado Estado de la partida.
 * @returns {Jugador} Jugador local.
 */
export function jugadorLocal(estado) {
  return estado.jugadores.find((jugador) => jugador.id === estado.jugadorLocalId);
}

/**
 * Anota un evento para la realimentación (sonido, animación o mensaje).
 * @param {EstadoJuego} estado Estado de la partida.
 * @param {Evento['tipo']} tipo Qué pasó.
 * @param {number} [jugadorId] A quién le pasó.
 * @param {number} [otroId] El otro involucrado.
 */
export function registrarEvento(estado, tipo, jugadorId, otroId) {
  estado.eventos.push({ tipo, jugadorId, otroId });
}
