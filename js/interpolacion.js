// suaviza el movimiento en el cliente: el servidor manda ENVIOS_POR_SEGUNDO estados y la
// pantalla dibuja unos 60, entonces entre un estado y el siguiente los jugadores y los
// proyectiles se dibujan a medio camino. solo cambia lo que se ve, nunca el resultado.

import { ENVIOS_POR_SEGUNDO } from './config.js';

/** @typedef {import('./estado.js').EstadoJuego} EstadoJuego */

/** Milisegundos entre dos estados del servidor. */
const ENTRE_ENVIOS = 1000 / ENVIOS_POR_SEGUNDO;

/**
 * Hasta dónde se sigue de largo si el siguiente estado llega tarde: 1 es frenar justo
 * en el último estado, 1.5 es seguir medio paso más en la misma dirección. Así un
 * atraso de la red no se ve como un frenazo, y si la conexión se cae no se va lejos.
 */
const AVANCE_MAXIMO = 1.5;

/**
 * Punto entre dos valores.
 * @param {number} desde Valor de partida.
 * @param {number} hasta Valor de llegada.
 * @param {number} avance De 0 (desde) a 1 (hasta).
 * @returns {number} Valor intermedio.
 */
function mezclar(desde, hasta, avance) {
  return desde + (hasta - desde) * avance;
}

/**
 * Mueve cada cosa (jugador o proyectil) entre su posición anterior y la nueva.
 * Las que no estaban antes salen directo en la nueva.
 * @template {{id: number, x: number, y: number}} Cosa
 * @param {Cosa[]} anteriores Como estaban.
 * @param {Cosa[]} actuales Como llegaron.
 * @param {number} avance De 0 a 1.
 * @returns {Cosa[]} Copias a medio camino.
 */
function interpolarLista(anteriores, actuales, avance) {
  const porId = new Map(anteriores.map((cosa) => [cosa.id, cosa]));
  return actuales.map((cosa) => {
    const antes = porId.get(cosa.id);
    if (!antes) return cosa;
    return { ...cosa, x: mezclar(antes.x, cosa.x, avance), y: mezclar(antes.y, cosa.y, avance) };
  });
}

/**
 * Qué tanto del camino hacia el último estado ya se recorrió. El camino empieza en el
 * cuadro que se veía cuando llegó el estado (no en la llegada) y termina cuando toca el
 * siguiente estado. Si el reloj empezara en la llegada, el rato entre ese cuadro y la
 * llegada se perdería y en cada estado habría un cuadro lento: eso era el tirón.
 * @param {number} inicio performance.now() del último cuadro dibujado antes de la llegada.
 * @param {number} llegada performance.now() de cuando llegó el último estado.
 * @param {number} ahora performance.now() del cuadro.
 * @returns {number} De 0 a AVANCE_MAXIMO (más de 1 es seguir de largo).
 */
export function avanceDesde(inicio, llegada, ahora) {
  return Math.min(AVANCE_MAXIMO, (ahora - inicio) / (llegada + ENTRE_ENVIOS - inicio));
}

/**
 * Estado para dibujar entre el que se veía y el que llegó.
 * @param {EstadoJuego|null} anterior Lo que se estaba dibujando cuando llegó el nuevo.
 * @param {EstadoJuego} actual Último estado del servidor.
 * @param {number} avance De 0 a AVANCE_MAXIMO, ver avanceDesde.
 * @returns {EstadoJuego} Estado a medio camino, o un poco más allá si el siguiente tarda.
 */
export function interpolarEstado(anterior, actual, avance) {
  if (!anterior) return actual;
  return {
    ...actual,
    jugadores: interpolarLista(anterior.jugadores, actual.jugadores, avance),
    proyectiles: interpolarLista(anterior.proyectiles, actual.proyectiles, avance),
    zona: { ...actual.zona, radio: mezclar(anterior.zona.radio, actual.zona.radio, avance) },
  };
}
