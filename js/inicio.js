// pagina de inicio: crear una sala o unirse a una con su codigo.
// si el servidor acepta, se guarda la sesion de esta pestaña y se pasa a la sala de espera.

import { conectar, pedir } from './conexion.js';
import { borrarSesion, guardarNombre, guardarSesion, leerNombre, leerSesion } from './sesion.js';

/** @typedef {import('socket.io-client').Socket} Socket */
/** @typedef {'crear'|'unirse'} Accion */

/** Qué decirle al jugador por cada error del servidor. */
const ERRORES = {
  'jugada-invalida': 'El nickname tiene que tener entre 3 y 16 letras.',
  'sala-inexistente': 'No hay ninguna sala con ese código. Revísalo e intenta otra vez.',
  'sala-llena': 'Esa sala ya está llena.',
  'partida-en-curso': 'Esa sala está en plena partida. Espera a que termine y vuelve a intentar.',
  'sin-respuesta': 'El servidor no respondió. Revisa la conexión e intenta otra vez.',
};

/**
 * Muestra un mensaje debajo del formulario (lo lee el lector de pantalla).
 * @param {string} texto Mensaje, o texto vacío para limpiarlo.
 */
function avisar(texto) {
  document.getElementById('aviso').textContent = texto;
}

/**
 * Qué quiere hacer el jugador. Con Enter el navegador usa el primer botón (crear),
 * así que si estaba escribiendo un código se toma como unirse.
 * @param {SubmitEvent} evento Envío del formulario.
 * @param {HTMLInputElement} campoCodigo Campo del código.
 * @returns {Accion} Crear sala o unirse.
 */
function elegirAccion(evento, campoCodigo) {
  if (evento.submitter?.value === 'unirse') return 'unirse';
  const escribiendoCodigo = document.activeElement === campoCodigo && campoCodigo.value.trim() !== '';
  return escribiendoCodigo ? 'unirse' : 'crear';
}

/**
 * Si esta pestaña ya estaba en otra sala, se sale de esa antes de entrar a una nueva,
 * así no queda ahí un jugador desconectado ocupando lugar.
 * @param {Socket} socket Conexión abierta.
 */
async function dejarSalaAnterior(socket) {
  const sesion = leerSesion();
  if (!sesion) return;
  const vuelta = await pedir(socket, 'reconectar', { codigo: sesion.codigo, token: sesion.token });
  if (vuelta.ok) await pedir(socket, 'salir');
  borrarSesion();
}

/**
 * Pide crear la sala o unirse. Si sale bien guarda la sesión y pasa a la sala de espera.
 * @param {Socket} socket Conexión abierta.
 * @param {Accion} accion Crear sala o unirse.
 * @param {string} nombre Nickname.
 * @param {string} codigo Código de la sala (solo para unirse).
 */
async function entrar(socket, accion, nombre, codigo) {
  await dejarSalaAnterior(socket);
  const respuesta = accion === 'crear'
    ? await pedir(socket, 'crear-sala', { nombre })
    : await pedir(socket, 'unirse', { codigo, nombre });
  if (!respuesta.ok) {
    avisar(ERRORES[respuesta.error] ?? `No se pudo entrar a la sala (${respuesta.error}).`);
    return;
  }
  guardarNombre(nombre);
  guardarSesion({ codigo: respuesta.codigo ?? codigo, token: respuesta.token, jugadorId: respuesta.jugadorId });
  location.assign('lobby.html');
}

/**
 * Atiende el formulario. Mientras espera al servidor los botones quedan apagados
 * para no crear dos salas con doble click.
 * @param {Socket} socket Conexión abierta.
 * @param {HTMLFormElement} formulario Formulario del inicio.
 */
function escucharFormulario(socket, formulario) {
  const campoCodigo = /** @type {HTMLInputElement} */ (formulario.elements.namedItem('codigo'));
  const campoNombre = /** @type {HTMLInputElement} */ (formulario.elements.namedItem('nickname'));
  const botones = formulario.querySelectorAll('button[type="submit"]');
  formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const accion = elegirAccion(evento, campoCodigo);
    const codigo = campoCodigo.value.trim().toUpperCase();
    if (accion === 'unirse' && !codigo) {
      avisar('Escribe el código de la sala a la que te quieres unir.');
      campoCodigo.focus();
      return;
    }
    avisar('');
    for (const boton of botones) boton.disabled = true;
    await entrar(socket, accion, campoNombre.value.trim(), codigo);
    for (const boton of botones) boton.disabled = false;
  });
}

/**
 * Setup del inicio: pone el último nickname y conecta el formulario con el servidor.
 */
function iniciarInicio() {
  const formulario = /** @type {HTMLFormElement} */ (document.getElementById('inicio'));
  const campoNombre = /** @type {HTMLInputElement} */ (formulario.elements.namedItem('nickname'));
  if (!campoNombre.value) campoNombre.value = leerNombre();
  escucharFormulario(conectar(), formulario);
}

// el script es async, puede correr antes de que termine de cargar la pagina
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciarInicio);
} else {
  iniciarInicio();
}
