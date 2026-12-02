// partida en el servidor (persona 2).
// PROVISIONAL: las firmas son las de docs/entrega-06.md y no se cambian sin avisar.
// el contenido lo reemplaza la persona 2; mientras tanto deja probar las salas.
/* eslint-disable no-unused-vars -- provisional, se quita al implementarlo */

/** @typedef {import('./salas.js').Sala} Sala */
/** @typedef {{ ok: true } | { ok: false, error: string }} Respuesta */

/** Segundos que dura la partida falsa. */
const DURACION_PROVISIONAL = 5;

/**
 * Arranca la partida de la sala. Provisional: no corre la lógica, solo cambia la
 * fase y termina sola, para poder probar crear, iniciar y volver a la espera.
 * @param {Sala} sala Sala que empieza a jugar.
 * @param {(evento: string, datos: unknown) => void} emitir Le manda un mensaje a toda la sala.
 * @param {() => void} alTerminar Se llama cuando la sala ya volvió a 'espera'.
 */
export function iniciarPartida(sala, emitir, alTerminar) {
  sala.fase = 'jugando';
  sala.intervalo = setTimeout(() => {
    sala.fase = 'espera';
    sala.resultados = [];
    alTerminar();
  }, DURACION_PROVISIONAL * 1000);
}

/**
 * Valida { dx, dy } y lo guarda en la intención del jugador.
 * @param {Sala} sala Sala del jugador.
 * @param {number} jugadorId Id del jugador en la sala (y en el estado).
 * @param {unknown} datos Lo que mandó el cliente.
 * @returns {Respuesta} Lo que se le responde al cliente.
 */
export function aplicarIntencion(sala, jugadorId, datos) {
  return { ok: true };
}

/**
 * Prende el especial del jugador para el siguiente tick.
 * @param {Sala} sala Sala del jugador.
 * @param {number} jugadorId Id del jugador.
 * @returns {Respuesta} Lo que se le responde al cliente.
 */
export function aplicarEspecial(sala, jugadorId) {
  return { ok: true };
}

/**
 * Para el loop si la sala se queda vacía a media partida.
 * @param {Sala} sala Sala que se cierra.
 */
export function detenerPartida(sala) {
  clearTimeout(sala.intervalo);
}
