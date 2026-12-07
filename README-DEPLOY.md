# Déployer iChess sur Render (gratuit)

Le projet tourne en production avec **un seul service** : `server/serve.mjs` sert
le front compilé (`dist/`) **et** le relais WebSocket sur le même domaine.
Le client se connecte donc à `wss://<votre-adresse>.onrender.com/ws` : une seule
URL suffit, le jeu en ligne fonctionne sans configuration supplémentaire.

En local, rien ne change : `npm run dev` (Vite sur 5173) et `npm run server`
(relais sur 8787), ou simplement `npm run build && npm start`.

## Étapes côté Render

1. **Créer un compte** sur <https://render.com> (connexion possible avec GitHub).
2. **Autoriser le dépôt** : lors de la connexion GitHub, Render demande l'accès
   aux dépôts. Autorisez le compte `kadadaher0-create` (ou seulement le dépôt
   iChess). Si le dépôt n'apparaît pas, ouvrez les réglages GitHub de Render et
   donnez-lui l'accès à ce dépôt.
3. **New → Web Service**, choisissez le dépôt `ichess`.
4. Laissez les valeurs par défaut : Render lit `render.yaml` et applique
   - **Runtime** : Node
   - **Build Command** : `npm install && npm run build`
   - **Start Command** : `npm start`
   - **Plan** : Free
   - la variable `PORT` est fournie automatiquement par Render, ne la créez pas.
5. Cliquez sur **Create Web Service** et attendez la fin du premier build
   (quelques minutes). L'URL publique ressemble à
   `https://ichess-xxxx.onrender.com`.

## À savoir sur le plan gratuit

- Le service **s'endort** après environ 15 minutes sans visite : la première
  ouverture suivante prend 30 à 60 secondes (écran de chargement), c'est normal.
- Pas de disque persistant : les profils, parties et l'Elo sont stockés dans le
  navigateur (localStorage), donc ils survivent ; les salles en ligne, elles,
  sont en mémoire et disparaissent au redémarrage du service.
- Vérification de santé : `https://<adresse>/health` doit répondre
  `{"ok":true,"rooms":0}`.

## Mise à jour

Chaque `git push` sur la branche suivie par Render déclenche un nouveau
déploiement automatique.
