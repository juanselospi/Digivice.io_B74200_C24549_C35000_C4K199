// lo que el navegador recuerda del jugador (persona 3).
// sessionStorage: la sesion de la sala (codigo, token, id). es uno por pestaña y sobrevive
// a recargar, asi dos ventanas en la misma compu no se roban el lugar.
// localStorage: el nombre y los mejores marcadores, que se quedan aunque se cierre todo.

/** @typedef {import('./estado.js').TipoData} TipoData */

/**
 * Lo que hace falta para volver a la sala con 'reconectar'.
 * @typedef {object} Sesion
 * @property {string} codigo Codigo de la sala.
 * @property {string} token Secreto que dio el servidor al crear o unirse.
 * @property {number} jugadorId
 */

/**
 * Una partida del jugador en este navegador.
 * @typedef {object} Marcador
 * @property {string} nombre Con el que jugo.
 * @property {number} puntaje Su puntaje maximo en esa partida.
 * @property {number} puesto 1 es el ganador.
 * @property {number} jugadores Cuantos habia en la partida.
 * @property {1|2|3} etapa Etapa a la que llego.
 * @property {number} eliminaciones
 * @property {string} fecha Cuando se jugo (ISO).
 */

/**
 * Fila de los resultados que manda el servidor en el mensaje 'sala'.
 * @typedef {object} Resultado
 * @property {number} id
 * @property {string} nombre
 * @property {boolean} esBot
 * @property {number} hp
 * @property {number} puntajeMaximo
 * @property {1|2|3} etapa
 * @property {number} eliminaciones
 * @property {boolean} vivo
 */

/** Llaves en el storage, con prefijo para no chocar con otras paginas del mismo servidor. */
const LLAVE = {
  sesion: 'digivice.sesion',
  nombre: 'digivice.nombre',
  marcadores: 'digivice.marcadores',
  ultimosResultados: 'digivice.ultimosResultados',
};

/** Cuantos marcadores se guardan. */
const MAXIMO_MARCADORES = 5;

/**
 * Lee un JSON del storage. Si no hay nada, esta corrupto o el navegador no deja
 * usar el storage (modo privado), devuelve null en vez de tronar.
 * @param {Storage} almacen sessionStorage o localStorage.
 * @param {string} llave Llave a leer.
 * @returns {unknown} Lo guardado, o null.
 */
function leerJson(almacen, llave) {
  try {
    return JSON.parse(almacen.getItem(llave) ?? 'null');
  } catch {
    return null;
  }
}

/**
 * Guarda un valor como JSON. Si el storage esta lleno o bloqueado, simplemente no se guarda.
 * @param {Storage} almacen sessionStorage o localStorage.
 * @param {string} llave Llave a escribir.
 * @param {unknown} valor Lo que se guarda.
 */
function guardarJson(almacen, llave, valor) {
  try {
    almacen.setItem(llave, JSON.stringify(valor));
  } catch {
    // sin storage el juego sigue, solo no se recuerda nada
  }
}

/**
 * Revisa que lo leido tenga forma de sesion.
 * @param {unknown} valor Lo que salio del storage.
 * @returns {valor is Sesion} Si se puede usar.
 */
function esSesion(valor) {
  return typeof valor === 'object' && valor !== null
    && typeof valor.codigo === 'string' && typeof valor.token === 'string'
    && Number.isInteger(valor.jugadorId);
}

/**
 * Guarda la sesion despues de crear o unirse a una sala.
 * @param {Sesion} sesion Codigo, token y jugadorId que respondio el servidor.
 */
export function guardarSesion(sesion) {
  const { codigo, token, jugadorId } = sesion;
  guardarJson(sessionStorage, LLAVE.sesion, { codigo, token, jugadorId });
}

/**
 * Sesion de esta pestaña, si hay una.
 * @returns {Sesion|null} La sesion, o null si no esta en ninguna sala.
 */
export function leerSesion() {
  const valor = leerJson(sessionStorage, LLAVE.sesion);
  return esSesion(valor) ? valor : null;
}

/**
 * Olvida la sala: al salir o cuando el servidor dice que la sesion ya no sirve.
 */
export function borrarSesion() {
  try {
    sessionStorage.removeItem(LLAVE.sesion);
    sessionStorage.removeItem(LLAVE.ultimosResultados);
  } catch {
    // sin storage no hay nada que borrar
  }
}

/**
 * Guarda el nombre para no tener que escribirlo cada vez.
 * @param {string} nombre Nombre del jugador.
 */
export function guardarNombre(nombre) {
  guardarJson(localStorage, LLAVE.nombre, nombre);
}

/**
 * Ultimo nombre que uso el jugador en este navegador.
 * @returns {string} El nombre, o texto vacio si nunca ha jugado.
 */
export function leerNombre() {
  const nombre = leerJson(localStorage, LLAVE.nombre);
  return typeof nombre === 'string' ? nombre : '';
}

/**
 * Revisa que un marcador leido del storage tenga los campos que se dibujan.
 * @param {unknown} valor Lo que salio del storage.
 * @returns {valor is Marcador} Si se puede mostrar.
 */
function esMarcador(valor) {
  // la fecha se revisa porque una invalida hace tronar el formato de fecha al dibujar
  return typeof valor === 'object' && valor !== null
    && typeof valor.nombre === 'string' && Number.isFinite(valor.puntaje)
    && Number.isInteger(valor.puesto) && Number.isInteger(valor.etapa)
    && !Number.isNaN(Date.parse(valor.fecha));
}

/**
 * Mejores marcadores de este navegador, del mayor puntaje al menor.
 * @returns {Marcador[]} Hasta MAXIMO_MARCADORES partidas.
 */
export function leerMarcadores() {
  const lista = leerJson(localStorage, LLAVE.marcadores);
  return Array.isArray(lista) ? lista.filter(esMarcador) : [];
}

/**
 * Arma el marcador del jugador a partir de los resultados de la partida.
 * @param {Resultado[]} resultados Clasificacion final, el primero es el ganador.
 * @param {number} jugadorId Id del jugador de esta pestaña.
 * @returns {Marcador|null} Su marcador, o null si no jugo esa partida.
 */
function marcadorDe(resultados, jugadorId) {
  const puesto = resultados.findIndex((fila) => fila.id === jugadorId && !fila.esBot);
  if (puesto === -1) return null;
  const fila = resultados[puesto];
  return {
    nombre: fila.nombre, puntaje: fila.puntajeMaximo, puesto: puesto + 1,
    jugadores: resultados.length, etapa: fila.etapa, eliminaciones: fila.eliminaciones,
    fecha: new Date().toISOString(),
  };
}

/**
 * Revisa si estos resultados ya se guardaron. El servidor manda los mismos
 * resultados en cada mensaje 'sala' hasta la siguiente partida, y al recargar
 * se vuelven a recibir, asi que sin esto la misma partida se contaria varias veces.
 * @param {Resultado[]} resultados Clasificacion recibida.
 * @returns {boolean} Si son nuevos.
 */
function sonNuevos(resultados) {
  const huella = JSON.stringify(resultados);
  if (leerJson(sessionStorage, LLAVE.ultimosResultados) === huella) return false;
  guardarJson(sessionStorage, LLAVE.ultimosResultados, huella);
  return true;
}

/**
 * Suma la partida del jugador a sus mejores marcadores, si es nueva y le alcanza
 * para entrar en la lista.
 * @param {Resultado[]|null} resultados Clasificacion final que mando el servidor.
 * @param {number} jugadorId Id del jugador de esta pestaña.
 * @returns {Marcador[]} Los marcadores como quedaron.
 */
export function registrarResultados(resultados, jugadorId) {
  if (!Array.isArray(resultados) || resultados.length === 0 || !sonNuevos(resultados)) {
    return leerMarcadores();
  }
  const nuevo = marcadorDe(resultados, jugadorId);
  if (!nuevo) return leerMarcadores();
  const lista = [...leerMarcadores(), nuevo]
    .sort((uno, otro) => otro.puntaje - uno.puntaje)
    .slice(0, MAXIMO_MARCADORES);
  guardarJson(localStorage, LLAVE.marcadores, lista);
  return lista;
}
