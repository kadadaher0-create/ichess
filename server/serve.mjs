// iChess - serveur unique de production.
// Sert le front compile (dist/) et le relais WebSocket sur le MEME port et la
// meme origine : le client se connecte alors a wss://<domaine>/ws.
// Lancement : npm start  (PORT fourni par l'hebergeur, 8080 par defaut)

import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRelay } from './relay.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(__dirname, '..', 'dist');
const INDEX = path.join(DIST, 'index.html');
const PORT = Number(process.env.PORT) || 8080;
const HOST = '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

const relay = createRelay();

function sendFile(res, file, status = 200) {
  const ext = path.extname(file).toLowerCase();
  const headers = { 'content-type': MIME[ext] || 'application/octet-stream' };
  // les fichiers de dist/assets portent un hash : cache long ; l'index jamais.
  headers['cache-control'] = file.includes(`${path.sep}assets${path.sep}`)
    ? 'public, max-age=31536000, immutable'
    : 'no-cache';
  res.writeHead(status, headers);
  createReadStream(file).pipe(res);
}

const server = http.createServer((req, res) => {
  if (relay.handleHttp(req, res)) return;

  let urlPath;
  try {
    urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch {
    res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Requete invalide.');
    return;
  }

  if (!existsSync(INDEX)) {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('dist/ absent : lancez « npm run build » avant « npm start ».');
    return;
  }

  const candidate = path.resolve(DIST, '.' + (urlPath.startsWith('/') ? urlPath : '/' + urlPath));
  if (candidate.startsWith(DIST) && existsSync(candidate) && statSync(candidate).isFile()) {
    sendFile(res, candidate);
    return;
  }

  // application monopage : toute autre route renvoie index.html
  sendFile(res, INDEX);
});

relay.attach(server);

server.listen(PORT, HOST, () => {
  console.log(`iChess ecoute sur http://${HOST}:${PORT} (front + relais WebSocket sur /ws)`);
  console.log(`Front servi depuis ${DIST}`);
});
