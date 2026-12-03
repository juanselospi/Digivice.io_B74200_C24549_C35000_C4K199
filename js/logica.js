// pasos de logica para el server, que no puede importar main.js porque toca el DOM

import { actualizarBots } from './bots.js';
import { moverJugadores } from './movimiento.js';
import { actualizarOrbes } from './orbes.js';
import { actualizarZona } from './zona.js';
import { actualizarCombate } from './combate.js';
import { actualizarEspeciales } from './especial.js';
import { actualizarPartida } from './partida.js';

/** @typedef {import('./estado.js').EstadoJuego} EstadoJuego */

/**
 * Los mismos de main.js menos aplicarEntrada: en el server las intenciones llegan por el socket.
 * @type {Array<(estado: EstadoJuego, dt: number) => void>}
 */
export const PASOS_LOGICA = [
  actualizarBots,
  moverJugadores,
  actualizarOrbes,
  actualizarZona,
  actualizarCombate,
  actualizarEspeciales,
  actualizarPartida,
];
