// resultados de la ultima partida y mejores marcadores del navegador (persona 3).
// los resultados vienen del servidor en el mensaje 'sala', los marcadores de localStorage.

import { ETAPAS } from '../config.js';
import { crearCelda, elemento } from './dibujar.js';

/** @typedef {import('../sesion.js').Resultado} Resultado */
/** @typedef {import('../sesion.js').Marcador} Marcador */

/** Formato de numeros como en el HUD: 1 265. */
const NUMERO = new Intl.NumberFormat('es-CR');
/** Formato de la fecha de cada marcador. */
const FECHA = new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium' });

/**
 * Nombre con lo que hace falta para reconocerlo en la tabla.
 * @param {Resultado} fila Fila de resultados.
 * @param {number} jugadorId Id del jugador de esta pestaña.
 * @returns {string} Nombre con (tú) o (bot).
 */
function nombreEnTabla(fila, jugadorId) {
  if (fila.esBot) return `${fila.nombre} (bot)`;
  return fila.id === jugadorId ? `${fila.nombre} (tú)` : fila.nombre;
}

/**
 * Fila de la clasificacion final.
 * @param {Resultado} fila Resultado de un jugador.
 * @param {number} indice Posicion en la lista (0 es el ganador).
 * @param {number} jugadorId Id del jugador de esta pestaña.
 * @returns {HTMLTableRowElement} La fila.
 */
function filaResultado(fila, indice, jugadorId) {
  const tr = document.createElement('tr');
  if (fila.id === jugadorId && !fila.esBot) tr.setAttribute('aria-current', 'true');
  tr.append(
    crearCelda('td', `${indice + 1}`),
    crearCelda('th', nombreEnTabla(fila, jugadorId)),
    crearCelda('td', NUMERO.format(fila.puntajeMaximo)),
    crearCelda('td', ETAPAS[fila.etapa]?.nombre ?? `Etapa ${fila.etapa}`),
    crearCelda('td', `${fila.eliminaciones}`),
  );
  return tr;
}

/**
 * Tabla de la ultima partida. Si todavia no se ha jugado, la seccion no se ve.
 * @param {Resultado[]|null} resultados Clasificacion final que mando el servidor.
 * @param {number} jugadorId Id del jugador de esta pestaña.
 */
export function dibujarResultados(resultados, jugadorId) {
  const hay = Array.isArray(resultados) && resultados.length > 0;
  elemento('resultados').hidden = !hay;
  if (!hay) return;
  const filas = resultados.map((fila, indice) => filaResultado(fila, indice, jugadorId));
  elemento('lista-resultados').replaceChildren(...filas);
}

/**
 * Un marcador de la lista: puntaje en negrita y el resto del detalle.
 * @param {Marcador} marcador Partida guardada.
 * @returns {HTMLLIElement} El elemento de la lista.
 */
function itemMarcador(marcador) {
  const item = document.createElement('li');
  const puntaje = document.createElement('strong');
  puntaje.textContent = `${NUMERO.format(marcador.puntaje)} pts`;
  const detalle = `${marcador.puesto}.º de ${marcador.jugadores} · ${ETAPAS[marcador.etapa]?.nombre ?? ''}`
    + ` · ${marcador.eliminaciones} eliminaciones · ${marcador.nombre} · ${FECHA.format(new Date(marcador.fecha))}`;
  item.append(puntaje, ` ${detalle}`);
  return item;
}

/**
 * Lista de mejores marcadores de este navegador.
 * @param {Marcador[]} marcadores Del mejor al peor.
 */
export function dibujarMarcadores(marcadores) {
  elemento('lista-marcadores').replaceChildren(...marcadores.map(itemMarcador));
  elemento('sin-marcadores').hidden = marcadores.length > 0;
}
