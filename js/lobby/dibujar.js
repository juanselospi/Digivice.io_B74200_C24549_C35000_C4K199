// dibuja la sala de espera a partir del ultimo mensaje 'sala' (persona 3).
// solo lee el objeto lobby y escribe en el DOM. los nombres los escribe otra gente,
// por eso todo va con textContent y nunca con innerHTML.

import { CANTIDAD_JUGADORES } from '../config.js';

/**
 * @typedef {object} JugadorPublico
 * @property {number} id
 * @property {string} nombre
 * @property {boolean} conectado
 */

/**
 * Lo que manda el servidor en el mensaje 'sala'.
 * @typedef {object} DatosSala
 * @property {string} codigo
 * @property {number} anfitrionId
 * @property {JugadorPublico[]} jugadores
 * @property {{ bots: number }} config
 * @property {'espera'|'jugando'} fase
 * @property {import('../sesion.js').Resultado[]|null} resultados
 */

/**
 * Todo lo que sabe la pagina del lobby. Es lo unico que cambia, lo demas se dibuja de aca.
 * @typedef {object} Lobby
 * @property {DatosSala|null} sala Ultimo mensaje 'sala', null mientras conecta.
 * @property {number} jugadorId Id del jugador de esta pestaña.
 */

/** Humanos conectados que hacen falta para iniciar, igual que en salas.js. */
const MINIMO_PARA_INICIAR = 2;

/**
 * Elemento de la pagina por id.
 * @param {string} id Id del elemento.
 * @returns {HTMLElement} El elemento.
 */
export function elemento(id) {
  return document.getElementById(id);
}

/**
 * Celda nueva con texto.
 * @param {'th'|'td'} tipo Encabezado de fila o celda normal.
 * @param {string} texto Lo que dice.
 * @param {string} [clases] Clases de la celda.
 * @returns {HTMLTableCellElement} La celda.
 */
export function crearCelda(tipo, texto, clases = '') {
  const celda = document.createElement(tipo);
  celda.textContent = texto;
  if (clases) celda.className = clases;
  if (tipo === 'th') celda.scope = 'row';
  return celda;
}

/**
 * Cantidad con su palabra en singular o plural: 1 bot, 2 bots.
 * @param {number} cantidad Cuantos hay.
 * @param {string} singular Palabra para 1.
 * @param {string} plural Palabra para los demas.
 * @returns {string} Por ejemplo "1 bot".
 */
function contar(cantidad, singular, plural) {
  return `${cantidad} ${cantidad === 1 ? singular : plural}`;
}

/**
 * Cuantos humanos de la sala estan conectados ahora.
 * @param {DatosSala} sala Sala recibida.
 * @returns {number} Conectados.
 */
function conectados(sala) {
  return sala.jugadores.filter((jugador) => jugador.conectado).length;
}

/**
 * Codigo de la sala y cuantos hay, arriba en el encabezado y en grande.
 * @param {DatosSala} sala Sala recibida.
 */
function dibujarEncabezado(sala) {
  elemento('sala-codigo').textContent = sala.codigo;
  elemento('codigo-grande').textContent = sala.codigo;
  const humanos = contar(sala.jugadores.length, 'jugador', 'jugadores');
  elemento('sala-ocupacion').textContent = `${humanos}, ${contar(conectados(sala), 'conectado', 'conectados')}`;
}

/**
 * Barra de cupo: humanos mas bots, de los 6 lugares.
 * @param {DatosSala} sala Sala recibida.
 */
function dibujarCupo(sala) {
  const humanos = sala.jugadores.length;
  const ocupados = humanos + sala.config.bots;
  const cupo = /** @type {HTMLMeterElement} */ (elemento('cupo'));
  cupo.value = ocupados;
  cupo.textContent = `${ocupados} de ${CANTIDAD_JUGADORES}`;
  const detalle = `${contar(humanos, 'persona', 'personas')} y ${contar(sala.config.bots, 'bot', 'bots')}`;
  elemento('cupo-texto').textContent = `${ocupados} de ${CANTIDAD_JUGADORES} lugares (${detalle})`;
}

/**
 * Fila de un jugador: nombre, si es el anfitrion y si esta conectado.
 * El estado lleva texto y forma (circulo lleno o punteado), no solo color.
 * @param {JugadorPublico} jugador Jugador de la sala.
 * @param {Lobby} lobby Estado de la pagina.
 * @returns {HTMLTableRowElement} La fila.
 */
function filaJugador(jugador, lobby) {
  const fila = document.createElement('tr');
  const esLocal = jugador.id === lobby.jugadorId;
  if (esLocal) fila.setAttribute('aria-current', 'true');
  const estado = jugador.conectado ? ['Conectado', 'estado--conectado'] : ['Desconectado', 'estado--desconectado'];
  fila.append(
    crearCelda('th', esLocal ? `${jugador.nombre} (tú)` : jugador.nombre),
    crearCelda('td', jugador.id === lobby.sala.anfitrionId ? 'Anfitrión' : 'Jugador'),
    crearCelda('td', estado[0], `estado ${estado[1]}`),
  );
  return fila;
}

/**
 * Tabla de jugadores de la sala, en orden de llegada.
 * @param {Lobby} lobby Estado de la pagina.
 */
function dibujarJugadores(lobby) {
  const filas = lobby.sala.jugadores.map((jugador) => filaJugador(jugador, lobby));
  elemento('lista-jugadores').replaceChildren(...filas);
}

/**
 * Mensaje de abajo de la configuracion: que falta para iniciar o a quien se espera.
 * @param {Lobby} lobby Estado de la pagina.
 * @param {boolean} esAnfitrion Si el de esta pestaña es el anfitrion.
 * @returns {string} Texto de la pista.
 */
function pistaConfig(lobby, esAnfitrion) {
  const { sala } = lobby;
  if (!esAnfitrion) {
    const anfitrion = sala.jugadores.find((jugador) => jugador.id === sala.anfitrionId);
    return `Esperando a que ${anfitrion?.nombre ?? 'el anfitrión'} inicie la partida.`;
  }
  if (conectados(sala) < MINIMO_PARA_INICIAR) return 'Hacen falta al menos 2 jugadores conectados para iniciar.';
  return 'Cuando estén todos, inicia la partida.';
}

/**
 * Campo de bots del anfitrion. No se le cambia el valor mientras lo esta escribiendo.
 * @param {DatosSala} sala Sala recibida.
 */
function dibujarCampoBots(sala) {
  const campo = /** @type {HTMLInputElement} */ (elemento('bots'));
  campo.max = String(CANTIDAD_JUGADORES - sala.jugadores.length);
  if (document.activeElement !== campo) campo.value = String(sala.config.bots);
}

/**
 * Configuracion de la partida: el anfitrion ve el formulario y el boton de iniciar,
 * los demas solo ven cuantos bots hay.
 * @param {Lobby} lobby Estado de la pagina.
 */
function dibujarConfig(lobby) {
  const esAnfitrion = lobby.sala.anfitrionId === lobby.jugadorId;
  elemento('config').hidden = !esAnfitrion;
  elemento('config-texto').hidden = esAnfitrion;
  elemento('config-texto').textContent = `Bots: ${lobby.sala.config.bots}`;
  dibujarCampoBots(lobby.sala);
  /** @type {HTMLButtonElement} */ (elemento('iniciar')).disabled = conectados(lobby.sala) < MINIMO_PARA_INICIAR;
  elemento('config-pista').textContent = pistaConfig(lobby, esAnfitrion);
}

/**
 * Dibuja todo lo de la sala con el ultimo mensaje recibido.
 * @param {Lobby} lobby Estado de la pagina, con la sala ya recibida.
 */
export function dibujarSala(lobby) {
  dibujarEncabezado(lobby.sala);
  dibujarCupo(lobby.sala);
  dibujarJugadores(lobby);
  dibujarConfig(lobby);
}

/**
 * Muestra un mensaje en el aviso de la pagina (lo lee el lector de pantalla).
 * @param {string} texto Mensaje, o texto vacio para limpiarlo.
 */
export function avisar(texto) {
  elemento('aviso').textContent = texto;
}
