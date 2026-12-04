// entrada del jugador local: flechas/WASD, barra espaciadora, joystick en celular y mouse.
// el cliente no mueve a nadie: le manda al servidor la direccion ('intencion') y el especial.
// el especial sale hacia donde se mueve con flechas o joystick, y si esta quieto hacia el mouse.

import { TICKS_POR_SEGUNDO } from './config.js';
import { arrastrarJoystick, crearJoystick, esconderJoystick, mostrarJoystick } from './joystick.js';

/** @typedef {import('socket.io-client').Socket} Socket */

/** Dirección [dx, dy] de cada tecla de movimiento (event.code). */
const DIRECCION_TECLA = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

/** Distancia mínima en px del centro del mapa para que el mouse mueva o apunte. */
const ZONA_MUERTA_MOUSE = 10;

/** Milisegundos mínimos entre dos 'intencion', así arrastrar el dedo no llena el socket. */
const ESPERA_ENVIO = 1000 / TICKS_POR_SEGUNDO;

/**
 * Lo que está tocando el jugador y lo último que se le mandó al servidor.
 * @typedef {object} Control
 * @property {Socket} socket Conexión con el servidor.
 * @property {{dx: number, dy: number}} direccion Dirección que quiere el jugador ahora.
 * @property {string} enviada Última dirección mandada, como texto para comparar.
 * @property {number} ultimoEnvio performance.now() del último envío.
 * @property {number|null} pendiente Timeout del envío que espera su turno.
 * @property {{dx: number, dy: number}|null} mira Hacia dónde apunta el mouse, null si no se ha movido.
 * @property {{dx: number, dy: number}|null} ultimaDireccion Última dirección en la que se movió.
 */

/**
 * Hace que el vector mida 1 (o 0), asi en diagonal no se va mas rapido.
 * @param {number} dx Componente horizontal.
 * @param {number} dy Componente vertical.
 * @returns {{dx: number, dy: number}} Vector normalizado.
 */
function normalizar(dx, dy) {
  const largo = Math.hypot(dx, dy);
  return largo === 0 ? { dx: 0, dy: 0 } : { dx: dx / largo, dy: dy / largo };
}

/**
 * Direccion con 3 decimales, para no mandar numeros tan largos por el socket.
 * @param {{dx: number, dy: number}} direccion Direccion a mandar.
 * @returns {{dx: number, dy: number}} Direccion redondeada.
 */
function redondear(direccion) {
  return { dx: Math.round(direccion.dx * 1000) / 1000, dy: Math.round(direccion.dy * 1000) / 1000 };
}

/**
 * Si el vector no es cero.
 * @param {{dx: number, dy: number}} direccion Vector a revisar.
 * @returns {boolean} Si apunta a algun lado.
 */
function apunta(direccion) {
  return direccion.dx !== 0 || direccion.dy !== 0;
}

/**
 * Manda la dirección al servidor si cambió desde el último envío.
 * @param {Control} control Estado de la entrada.
 * @param {boolean} [siempre] Mandarla aunque sea la misma (al reconectar).
 */
function enviarDireccion(control, siempre = false) {
  const datos = redondear(control.direccion);
  const texto = `${datos.dx},${datos.dy}`;
  if (!siempre && texto === control.enviada) return;
  control.socket.emit('intencion', datos);
  control.enviada = texto;
  control.ultimoEnvio = performance.now();
}

/**
 * Guarda la dirección nueva y la manda apenas toque, sin pasarse de ESPERA_ENVIO.
 * @param {Control} control Estado de la entrada.
 * @param {{dx: number, dy: number}} direccion Dirección nueva.
 */
function cambiarDireccion(control, direccion) {
  Object.assign(control.direccion, direccion);
  if (apunta(direccion)) control.ultimaDireccion = { ...direccion };
  if (control.pendiente !== null) return;
  const espera = Math.max(0, control.ultimoEnvio + ESPERA_ENVIO - performance.now());
  control.pendiente = setTimeout(() => {
    control.pendiente = null;
    enviarDireccion(control);
  }, espera);
}

/**
 * Hacia donde sale el especial: hacia donde se mueve con flechas o joystick, y si
 * esta quieto hacia el mouse. Sin mouse (movil), hacia donde se movio por ultima vez.
 * @param {Control} control Estado de la entrada.
 * @returns {{dx: number, dy: number}|null} Direccion, o null si no ha apuntado a ningun lado.
 */
function direccionEspecial(control) {
  if (apunta(control.direccion)) return control.direccion;
  return control.mira ?? control.ultimaDireccion;
}

/**
 * Pide el ataque especial hacia donde apunta el jugador. No hay autolock: si
 * todavia no apunta a ningun lado, no sale. El servidor lo apaga después de usarlo.
 * @param {Control} control Estado de la entrada.
 */
function lanzarEspecial(control) {
  const direccion = direccionEspecial(control);
  if (direccion) control.socket.emit('especial', redondear(direccion));
}

/**
 * Dirección que suman las teclas apretadas.
 * @param {Set<string>} teclas Códigos de las teclas de movimiento apretadas.
 * @returns {{dx: number, dy: number}} Dirección normalizada.
 */
function direccionTeclado(teclas) {
  let dx = 0;
  let dy = 0;
  for (const tecla of teclas) {
    dx += DIRECCION_TECLA[tecla][0];
    dy += DIRECCION_TECLA[tecla][1];
  }
  return normalizar(dx, dy);
}

/**
 * Dirección desde el centro del mapa (donde está el jugador) hacia el mouse.
 * @param {HTMLCanvasElement} lienzo Canvas del mapa.
 * @param {PointerEvent} evento Evento del mouse.
 * @returns {{dx: number, dy: number}} Dirección normalizada.
 */
function direccionMouse(lienzo, evento) {
  const caja = lienzo.getBoundingClientRect();
  const dx = evento.clientX - (caja.left + caja.width / 2);
  const dy = evento.clientY - (caja.top + caja.height / 2);
  return Math.hypot(dx, dy) < ZONA_MUERTA_MOUSE ? { dx: 0, dy: 0 } : normalizar(dx, dy);
}

/**
 * Dirección según el puntero: con el mouse hacia donde apunta, con el dedo el joystick.
 * @param {HTMLCanvasElement} lienzo Canvas del mapa.
 * @param {import('./joystick.js').Joystick} joystick Joystick de la página.
 * @param {PointerEvent} evento Evento del puntero.
 * @returns {{dx: number, dy: number}} Dirección.
 */
function direccionPuntero(lienzo, joystick, evento) {
  return evento.pointerType === 'mouse' ? direccionMouse(lienzo, evento) : arrastrarJoystick(joystick, evento);
}

/**
 * Escucha el teclado: movimiento con flechas/WASD y especial con espacio.
 * @param {Control} control Estado de la entrada.
 */
function escucharTeclado(control) {
  const teclas = new Set();
  window.addEventListener('keydown', (evento) => {
    if (evento.code in DIRECCION_TECLA) {
      evento.preventDefault();
      teclas.add(evento.code);
      cambiarDireccion(control, direccionTeclado(teclas));
    } else if (evento.code === 'Space') {
      evento.preventDefault();
      if (!evento.repeat) lanzarEspecial(control);
    }
  });
  window.addEventListener('keyup', (evento) => {
    if (teclas.delete(evento.code)) cambiarDireccion(control, direccionTeclado(teclas));
  });
  // si se sale de la ventana con una tecla apretada, que no se quede pegada
  window.addEventListener('blur', () => {
    teclas.clear();
    cambiarDireccion(control, direccionTeclado(teclas));
  });
}

/**
 * Escucha el mapa: con el dedo aparece el joystick donde se apoya, y con el mouse
 * (apretado) se camina hacia donde apunta. Solo cuenta el primer dedo, así se puede
 * tocar el especial con el otro.
 * @param {Control} control Estado de la entrada.
 * @param {HTMLCanvasElement} lienzo Canvas del mapa.
 * @param {import('./joystick.js').Joystick} joystick Joystick de la página.
 */
function escucharPuntero(control, lienzo, joystick) {
  let dedo = null;
  lienzo.addEventListener('pointerdown', (evento) => {
    if (dedo !== null) return;
    dedo = evento.pointerId;
    lienzo.setPointerCapture(dedo);
    if (evento.pointerType !== 'mouse') mostrarJoystick(joystick, evento);
    cambiarDireccion(control, direccionPuntero(lienzo, joystick, evento));
  });
  lienzo.addEventListener('pointermove', (evento) => {
    if (evento.pointerId === dedo) cambiarDireccion(control, direccionPuntero(lienzo, joystick, evento));
  });
  const soltar = (evento) => {
    if (evento.pointerId !== dedo) return;
    dedo = null;
    esconderJoystick(joystick);
    cambiarDireccion(control, { dx: 0, dy: 0 });
  };
  lienzo.addEventListener('pointerup', soltar);
  lienzo.addEventListener('pointercancel', soltar);
}

/**
 * Botón del especial. Se lanza al apoyar el dedo (no al soltarlo), así responde
 * al toque y se puede cancelar el touchend, que es lo que safari usa para hacer
 * zoom cuando se toca dos veces seguidas.
 * @param {Control} control Estado de la entrada.
 * @param {HTMLButtonElement} boton Botón del especial.
 */
function escucharBotonEspecial(control, boton) {
  boton.addEventListener('pointerdown', (evento) => {
    evento.preventDefault();
    lanzarEspecial(control);
  });
  // con enter sobre el botón solo llega el click (detail 0), sin pointerdown
  boton.addEventListener('click', (evento) => {
    if (evento.detail === 0) lanzarEspecial(control);
  });
  boton.addEventListener('touchend', (evento) => evento.preventDefault());
}

/**
 * Safari en iphone ignora user-scalable y hace zoom al pellizcar, por ejemplo con
 * un dedo en el joystick y otro en el especial. Su evento propio lo deja cancelar.
 */
function bloquearPellizco() {
  document.addEventListener('gesturestart', (evento) => evento.preventDefault());
}

/**
 * Escucha el mouse en toda la ventana (aunque pase por encima del HUD) para saber
 * hacia donde apunta desde el jugador, que siempre esta en el centro del mapa.
 * @param {Control} control Estado de la entrada.
 * @param {HTMLCanvasElement} lienzo Canvas del mapa.
 */
function escucharMira(control, lienzo) {
  window.addEventListener('pointermove', (evento) => {
    if (evento.pointerType !== 'mouse') return;
    const mira = direccionMouse(lienzo, evento);
    if (apunta(mira)) control.mira = mira;
  });
}

/**
 * Conecta los controles del jugador local con el servidor.
 * @param {Socket} socket Conexión con el servidor.
 * @param {HTMLCanvasElement} lienzo Canvas del mapa.
 * @param {HTMLButtonElement} botonEspecial Botón del ataque especial (para tap en móvil).
 * @param {SVGSVGElement} dibujoJoystick Svg del joystick que sale al tocar el mapa.
 * @returns {() => void} Vuelve a mandar la dirección actual. Sirve al reconectar,
 *   porque mientras no hubo conexión el servidor dejó quieto al Digimon.
 */
export function configurarEntrada(socket, lienzo, botonEspecial, dibujoJoystick) {
  /** @type {Control} */
  const control = {
    socket, direccion: { dx: 0, dy: 0 }, enviada: '0,0', ultimoEnvio: 0, pendiente: null,
    mira: null, ultimaDireccion: null,
  };
  escucharTeclado(control);
  escucharPuntero(control, lienzo, crearJoystick(dibujoJoystick));
  escucharMira(control, lienzo);
  escucharBotonEspecial(control, botonEspecial);
  bloquearPellizco();
  return () => enviarDireccion(control, true);
}
