// cliente del juego: vuelve a la sala con la sesion de esta pestaña, manda la entrada al
// servidor y dibuja cada estado que llega. la logica corre solo en el servidor
// (js/logica.js), el cliente nunca decide el resultado.

import { conectar, mantenerSesion, pedir } from './conexion.js';
import { borrarSesion, leerSesion } from './sesion.js';
import { desempaquetarEstado } from './paquete.js';
import { avanceDesde, interpolarEstado } from './interpolacion.js';
import { configurarEntrada } from './entrada.js';
import { crearVistaMapa } from './vista/mapa.js';
import { crearVistaHud } from './vista/hud.js';
import { crearVistaFin } from './vista/fin.js';
import { crearVistaFeedback } from './vista/feedback.js';

/** @typedef {import('./estado.js').EstadoJuego} EstadoJuego */
/** @typedef {import('./estado.js').Evento} Evento */
/** @typedef {import('./paquete.js').Paquete} Paquete */
/** @typedef {import('socket.io-client').Socket} Socket */
/** @typedef {(estado: EstadoJuego) => void} PasoVista */

/**
 * Lo que sabe esta página de la partida. Es lo único que cambia aquí.
 * @typedef {object} Cliente
 * @property {number} jugadorId Id del jugador de esta pestaña.
 * @property {EstadoJuego|null} recibido Último estado que mandó el servidor.
 * @property {EstadoJuego|null} desde Lo que se veía cuando llegó el último estado.
 * @property {EstadoJuego|null} dibujado Lo que se dibujó en el último cuadro.
 * @property {number} llegada performance.now() de cuando llegó el último estado.
 * @property {number} cuadro performance.now() del último cuadro que se dibujó.
 * @property {number} inicio El cuadro que se veía cuando llegó el último estado.
 * @property {Evento[]} eventos Eventos que llegaron y todavía no se dibujaron.
 */

/** Milisegundos que se ve el aviso antes de mandar al inicio cuando se pierde la sesión. */
const ESPERA_AL_INICIO = 2500;

/**
 * Arma los pasos de vista, (estado) => void. Solo leen el estado y dibujan.
 * @param {HTMLCanvasElement} lienzo Canvas del mapa.
 * @returns {PasoVista[]} Pasos de vista en orden.
 */
function crearPasosVista(lienzo) {
  return [
    crearVistaMapa(lienzo),
    crearVistaHud(document),
    crearVistaFin(document),
    crearVistaFeedback(document),
  ];
}

/**
 * Muestra un aviso de la conexión en medio del mapa.
 * @param {string} texto Mensaje, o texto vacío para quitarlo.
 */
function avisar(texto) {
  document.getElementById('conexion').textContent = texto;
}

/**
 * Llegó un estado: se arma con lo que ya se tenía y se guardan sus eventos
 * hasta el siguiente cuadro.
 * @param {Cliente} cliente Estado de la página.
 * @param {Paquete} paquete Lo que mandó el servidor.
 */
function recibirEstado(cliente, paquete) {
  if (!cliente.recibido) avisar('');
  cliente.desde = cliente.dibujado;
  cliente.inicio = cliente.cuadro;
  cliente.recibido = desempaquetarEstado(cliente.recibido, paquete);
  cliente.recibido.jugadorLocalId = cliente.jugadorId;
  cliente.llegada = performance.now();
  cliente.eventos.push(...paquete.eventos);
}

/**
 * Dibuja un cuadro a medio camino entre lo que se veía y el último estado.
 * Los eventos van solo en el primer cuadro, así feedback.js no los repite.
 * @param {Cliente} cliente Estado de la página.
 * @param {PasoVista[]} pasosVista Pasos de vista.
 * @param {number} ahora performance.now() del cuadro.
 */
function dibujarCuadro(cliente, pasosVista, ahora) {
  if (!cliente.recibido) return;
  const avance = avanceDesde(cliente.inicio, cliente.llegada, ahora);
  const estado = { ...interpolarEstado(cliente.desde, cliente.recibido, avance), eventos: cliente.eventos };
  cliente.eventos = [];
  cliente.dibujado = estado;
  cliente.cuadro = ahora;
  for (const dibujar of pasosVista) dibujar(estado);
}

/**
 * Dibuja en cada cuadro de la pantalla, aunque el servidor mande menos estados.
 * @param {Cliente} cliente Estado de la página.
 * @param {PasoVista[]} pasosVista Pasos de vista.
 */
function iniciarDibujo(cliente, pasosVista) {
  const cuadro = (ahora) => {
    dibujarCuadro(cliente, pasosVista, ahora);
    requestAnimationFrame(cuadro);
  };
  requestAnimationFrame(cuadro);
}

/**
 * La sala volvió a 'espera'. Si se vio el final, el modal de fin lleva a la sala con
 * "Continuar". Si no (se recargó o se cortó la red justo al final), se va directo.
 * @param {Cliente} cliente Estado de la página.
 */
function partidaTerminada(cliente) {
  if (cliente.recibido?.fase !== 'terminada') location.replace('lobby.html');
}

/**
 * El servidor ya no reconoce la sesión: se avisa y se vuelve al inicio.
 * @param {string} error Por qué se perdió.
 */
function perderSesion(error) {
  const motivo = error === 'sin-sesion' ? 'No estás en ninguna sala.' : 'La sala ya no existe o perdiste tu lugar.';
  avisar(`${motivo} Volviendo al inicio…`);
  setTimeout(() => location.replace('index.html'), ESPERA_AL_INICIO);
}

/**
 * Escucha al servidor: los estados, la sala y los cortes de conexión.
 * @param {Socket} socket Conexión abierta.
 * @param {Cliente} cliente Estado de la página.
 * @param {() => void} reenviarEntrada Vuelve a mandar la dirección actual.
 */
function escucharServidor(socket, cliente, reenviarEntrada) {
  socket.on('estado', (paquete) => recibirEstado(cliente, paquete));
  socket.on('sala', (sala) => {
    if (sala.fase === 'espera') partidaTerminada(cliente);
  });
  socket.on('disconnect', () => avisar('Se perdió la conexión. Reconectando…'));
  mantenerSesion(socket, (respuesta) => {
    cliente.jugadorId = respuesta.jugadorId;
    if (respuesta.fase === 'espera') return partidaTerminada(cliente);
    avisar(cliente.recibido ? '' : 'Esperando la partida…');
    reenviarEntrada();
  }, perderSesion);
}

/**
 * "Salir de la partida": avisa al servidor, olvida la sala y vuelve al inicio.
 * Sin js el botón es un enlace normal al inicio.
 * @param {Socket} socket Conexión abierta.
 */
function escucharSalir(socket) {
  document.getElementById('salir').addEventListener('click', async (evento) => {
    evento.preventDefault();
    await pedir(socket, 'salir');
    borrarSesion();
    location.assign('index.html');
  });
}

/**
 * Setup del juego: se conecta, conecta la entrada y empieza a dibujar lo que llegue.
 */
function iniciarJuego() {
  const sesion = leerSesion();
  if (!sesion) {
    perderSesion('sin-sesion');
    return;
  }
  document.getElementById('sala-codigo').textContent = `Sala ${sesion.codigo}`;
  /** @type {Cliente} */
  const cliente = {
    jugadorId: sesion.jugadorId, recibido: null, desde: null, dibujado: null, llegada: 0, cuadro: 0, inicio: 0, eventos: [],
  };
  const lienzo = /** @type {HTMLCanvasElement} */ (document.getElementById('mapa'));
  const botonEspecial = /** @type {HTMLButtonElement} */ (document.querySelector('.ataque__boton'));
  const socket = conectar();
  const joystick = /** @type {SVGSVGElement} */ (/** @type {unknown} */ (document.getElementById('joystick')));
  const reenviarEntrada = configurarEntrada(socket, lienzo, botonEspecial, joystick);
  escucharServidor(socket, cliente, reenviarEntrada);
  escucharSalir(socket);
  iniciarDibujo(cliente, crearPasosVista(lienzo));
}

// el script es async, puede correr antes de que termine de cargar la pagina
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciarJuego);
} else {
  iniciarJuego();
}
