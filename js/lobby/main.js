// sala de espera en tiempo real (persona 3): se conecta, vuelve a la sala con la sesion
// de esta pestaña y redibuja cada vez que llega el mensaje 'sala'.
// cuando el anfitrion inicia, todos pasan a juego.html, que reconecta con la misma sesion.

import { conectar, mantenerSesion, pedir } from '../conexion.js';
import { borrarSesion, guardarNombre, leerMarcadores, leerSesion, registrarResultados } from '../sesion.js';
import { avisar, dibujarSala, elemento } from './dibujar.js';
import { dibujarMarcadores, dibujarResultados } from './marcadores.js';

/** @typedef {import('./dibujar.js').Lobby} Lobby */
/** @typedef {import('./dibujar.js').DatosSala} DatosSala */

/** Milisegundos que se ve el aviso antes de mandar al inicio cuando se pierde la sesion. */
const ESPERA_AL_INICIO = 2500;

/** Que decirle al jugador por cada error del servidor, segun lo que intento hacer. */
const ERRORES = {
  configurar: { 'no-autorizado': 'Solo el anfitrión puede cambiar los bots.', 'jugada-invalida': 'Esa cantidad de bots no cabe en la sala.' },
  iniciar: { 'no-autorizado': 'Solo el anfitrión puede iniciar.', 'jugada-invalida': 'Hacen falta al menos 2 jugadores conectados para iniciar.' },
  general: { 'sin-respuesta': 'El servidor no respondió. Revisa la conexión e intenta otra vez.' },
};

/**
 * Texto para un error del servidor.
 * @param {'configurar'|'iniciar'} accion Lo que se intento.
 * @param {string} error Codigo del error.
 * @returns {string} Mensaje para el jugador.
 */
function textoError(accion, error) {
  return ERRORES[accion][error] ?? ERRORES.general[error] ?? `No se pudo (${error}).`;
}

/**
 * Pasa a la pagina del juego. juego.html vuelve a la sala con la misma sesion.
 */
function irAlJuego() {
  location.assign('juego.html');
}

/**
 * Llego un mensaje 'sala': se guarda y se redibuja todo. Si la partida empezo, al juego.
 * @param {Lobby} lobby Estado de la pagina.
 * @param {DatosSala} datos Lo que mando el servidor.
 */
function recibirSala(lobby, datos) {
  lobby.sala = datos;
  if (datos.fase === 'jugando') {
    irAlJuego();
    return;
  }
  dibujarSala(lobby);
  dibujarResultados(datos.resultados, lobby.jugadorId);
  dibujarMarcadores(registrarResultados(datos.resultados, lobby.jugadorId));
  const yo = datos.jugadores.find((jugador) => jugador.id === lobby.jugadorId);
  if (yo) guardarNombre(yo.nombre);
}

/**
 * El servidor ya no reconoce la sesion (la sala se cerro o el token no sirve):
 * se avisa y se vuelve al inicio.
 * @param {string} error Por que se perdio.
 */
function perderSesion(error) {
  const motivo = error === 'sin-sesion' ? 'No estás en ninguna sala.' : 'La sala ya no existe o perdiste tu lugar.';
  avisar(`${motivo} Volviendo al inicio…`);
  setTimeout(() => location.replace('index.html'), ESPERA_AL_INICIO);
}

/**
 * Manda un mensaje del anfitrion y muestra el error si el servidor lo rechaza.
 * @param {import('socket.io-client').Socket} socket Conexion abierta.
 * @param {'configurar'|'iniciar'} accion Mensaje a mandar.
 * @param {object} [datos] Datos del mensaje.
 */
async function pedirComoAnfitrion(socket, accion, datos) {
  const respuesta = await pedir(socket, accion, datos);
  avisar(respuesta.ok ? '' : textoError(accion, respuesta.error));
}

/**
 * Conecta el formulario del anfitrion: cambiar los bots e iniciar.
 * @param {import('socket.io-client').Socket} socket Conexion abierta.
 */
function escucharConfig(socket) {
  const campo = /** @type {HTMLInputElement} */ (elemento('bots'));
  campo.addEventListener('change', () => pedirComoAnfitrion(socket, 'configurar', { bots: campo.valueAsNumber }));
  elemento('config').addEventListener('submit', (evento) => {
    evento.preventDefault();
    pedirComoAnfitrion(socket, 'iniciar');
  });
}

/**
 * "Salir de la sesion": avisa al servidor, olvida la sala y vuelve al inicio.
 * Sin js el boton es un enlace normal al inicio.
 * @param {import('socket.io-client').Socket} socket Conexion abierta.
 */
function escucharSalir(socket) {
  elemento('salir').addEventListener('click', async (evento) => {
    evento.preventDefault();
    await pedir(socket, 'salir');
    borrarSesion();
    location.assign('index.html');
  });
}

/**
 * Escucha al servidor: el estado de la sala y los cortes de conexion.
 * @param {import('socket.io-client').Socket} socket Conexion abierta.
 * @param {Lobby} lobby Estado de la pagina.
 */
function escucharServidor(socket, lobby) {
  socket.on('sala', (datos) => recibirSala(lobby, datos));
  socket.on('disconnect', () => avisar('Se perdió la conexión. Reconectando…'));
  mantenerSesion(socket, (respuesta) => {
    lobby.jugadorId = respuesta.jugadorId;
    if (respuesta.fase === 'jugando') irAlJuego();
    else avisar('');
  }, perderSesion);
}

/**
 * Setup del lobby. Sin sesion en esta pestaña no hay sala a la que volver.
 */
function iniciarLobby() {
  const sesion = leerSesion();
  if (!sesion) {
    perderSesion('sin-sesion');
    return;
  }
  /** @type {Lobby} */
  const lobby = { sala: null, jugadorId: sesion.jugadorId };
  dibujarMarcadores(leerMarcadores());
  const socket = conectar();
  escucharServidor(socket, lobby);
  escucharConfig(socket);
  escucharSalir(socket);
}

// el script es async, puede correr antes de que termine de cargar la pagina
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciarLobby);
} else {
  iniciarLobby();
}
