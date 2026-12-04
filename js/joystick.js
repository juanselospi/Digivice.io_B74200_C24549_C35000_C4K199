// joystick para celular: donde se pone el dedo sobre el mapa aparece la base, y
// arrastrando hacia un lado el digimon camina hacia alla. mas lejos, mas rapido.
// solo cambia el dibujo del joystick (un svg encima del mapa), la direccion la manda entrada.js.

/** Radio de la base en px de pantalla. La palanca no se sale de ahí. */
const RADIO = 56;

/** Px que hay que arrastrar para empezar a caminar, así un toque no mueve. */
const ZONA_MUERTA = 8;

/** Fracción del radio a la que ya se va a toda velocidad. */
const VELOCIDAD_LLENA = 0.6;

/**
 * El joystick en pantalla y dónde empezó el dedo.
 * @typedef {object} Joystick
 * @property {SVGSVGElement} dibujo Svg con la base y la palanca.
 * @property {SVGCircleElement} palanca Círculo que sigue al dedo.
 * @property {{x: number, y: number}} origen Donde se apoyó el dedo (clientX/Y).
 */

/**
 * Busca el svg del joystick en la página.
 * @param {SVGSVGElement} dibujo Svg con un círculo .joystick__palanca adentro.
 * @returns {Joystick} Joystick escondido.
 */
export function crearJoystick(dibujo) {
  const palanca = /** @type {SVGCircleElement} */ (dibujo.querySelector('.joystick__palanca'));
  return { dibujo, palanca, origen: { x: 0, y: 0 } };
}

/**
 * Pone la base donde se apoyó el dedo.
 * @param {Joystick} joystick Joystick de la página.
 * @param {PointerEvent} evento Primer toque.
 */
export function mostrarJoystick(joystick, evento) {
  const caja = joystick.dibujo.parentElement.getBoundingClientRect();
  joystick.origen = { x: evento.clientX, y: evento.clientY };
  joystick.dibujo.style.left = `${evento.clientX - caja.left}px`;
  joystick.dibujo.style.top = `${evento.clientY - caja.top}px`;
  moverPalanca(joystick, 0, 0);
  // el svg no tiene la propiedad hidden de los elementos html, va como atributo
  joystick.dibujo.removeAttribute('hidden');
}

/**
 * Dibuja la palanca corrida desde el centro de la base.
 * @param {Joystick} joystick Joystick de la página.
 * @param {number} dx Px a la derecha, ya dentro del radio.
 * @param {number} dy Px hacia abajo, ya dentro del radio.
 */
function moverPalanca(joystick, dx, dy) {
  // el svg mide 100 unidades de lado y la base tiene radio 50
  const escala = 50 / RADIO;
  joystick.palanca.setAttribute('cx', String(50 + dx * escala));
  joystick.palanca.setAttribute('cy', String(50 + dy * escala));
}

/**
 * El dedo se movió: corre la palanca y dice hacia dónde y qué tan rápido caminar.
 * @param {Joystick} joystick Joystick de la página.
 * @param {PointerEvent} evento Movimiento del dedo.
 * @returns {{dx: number, dy: number}} Dirección con largo de 0 a 1.
 */
export function arrastrarJoystick(joystick, evento) {
  const dx = evento.clientX - joystick.origen.x;
  const dy = evento.clientY - joystick.origen.y;
  const distancia = Math.hypot(dx, dy);
  const dentro = Math.min(distancia, RADIO) / (distancia || 1);
  moverPalanca(joystick, dx * dentro, dy * dentro);
  if (distancia < ZONA_MUERTA) return { dx: 0, dy: 0 };
  const largo = Math.min(1, distancia / (RADIO * VELOCIDAD_LLENA));
  return { dx: (dx / distancia) * largo, dy: (dy / distancia) * largo };
}

/**
 * Se levantó el dedo: el joystick desaparece.
 * @param {Joystick} joystick Joystick de la página.
 */
export function esconderJoystick(joystick) {
  joystick.dibujo.setAttribute('hidden', '');
}
