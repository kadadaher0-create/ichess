// iChess - relais de jeu seul (developpement / Wi-Fi).
// Lancement : npm run server   (port 8787 par defaut)
// En production, server/serve.mjs sert le front et ce meme relais sur un seul port.

import http from 'node:http';
import { createRelay } from './relay.mjs';

const portEnv = Number(process.env.PORT);
const PORT = Number.isInteger(portEnv) && portEnv > 0 ? portEnv : 8787;
const HOST = process.env.HOST || '0.0.0.0';

const relay = createRelay();

const server = http.createServer((req, res) => {
  if (relay.handleHttp(req, res)) return;
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('iChess relay OK — connectez-vous via WebSocket\n');
});

relay.attach(server);

server.listen(PORT, HOST, () => {
  console.log(`iChess relay ecoute sur http://${HOST}:${PORT} (WebSocket ws://${HOST}:${PORT})`);
  console.log('Les joueurs doivent utiliser la meme adresse : ws://<ip-du-serveur>:' + PORT);
});
