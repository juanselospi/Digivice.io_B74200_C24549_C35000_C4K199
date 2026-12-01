// servidor del juego: Express sirve el sitio y Socket.IO lleva los mensajes de las salas.
// se corre con: npm start (o npm run dev, que se reinicia solo al guardar)

import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';

/** Puerto donde escucha. Se cambia con: PORT=4000 npm start */
const PUERTO = Number(process.env.PORT) || 3000;
/** Carpeta del repo, de donde salen las páginas. */
const RAIZ = fileURLToPath(new URL('.', import.meta.url));
/** Carpetas que el navegador puede pedir. servidor/, node_modules/, docs/ y design/ no. */
const CARPETAS_PUBLICAS = ['css', 'js', 'assets'];
/** Páginas de la raíz: /, /index.html, /juego.html... */
const PAGINA = /^\/([a-z-]+\.html)?$/;

/**
 * Arma la app de Express. Cada carpeta pública se sirve aparte, así una ruta con
 * ".." no llega al código del servidor ni a package.json.
 * @returns {import('express').Express} App lista para el servidor HTTP.
 */
function crearApp() {
  const app = express();
  for (const carpeta of CARPETAS_PUBLICAS) {
    app.use(`/${carpeta}`, express.static(join(RAIZ, carpeta)));
  }
  app.get(PAGINA, express.static(RAIZ));
  return app;
}

/**
 * IPs de esta compu en la red local.
 * @returns {string[]} Direcciones IPv4 que no son localhost.
 */
function direccionesLocales() {
  return Object.values(networkInterfaces())
    .flat()
    .filter((red) => red.family === 'IPv4' && !red.internal)
    .map((red) => red.address);
}

/**
 * Imprime a dónde entrar, para que en el Arcade Day los demás se conecten.
 */
function avisarDirecciones() {
  console.log(`Digivice.io en http://localhost:${PUERTO}`);
  for (const ip of direccionesLocales()) console.log(`En la red local: http://${ip}:${PUERTO}`);
}

/**
 * Explica el error más común al arrancar en vez de tirar el stack.
 * @param {Error & { code?: string }} error Error del servidor HTTP.
 */
function avisarError(error) {
  if (error.code !== 'EADDRINUSE') throw error;
  console.error(`El puerto ${PUERTO} está ocupado. Usa otro: PORT=${PUERTO + 1} npm start`);
  process.exit(1);
}

const servidorHttp = createServer(crearApp());
// los mensajes de la tabla de docs/entrega-06.md los atiende servidor/salas.js (persona 1)
new Server(servidorHttp);
servidorHttp.on('error', avisarError);
servidorHttp.listen(PUERTO, avisarDirecciones);
