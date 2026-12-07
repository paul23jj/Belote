# Atout Libre

Jeu de belote gratuit, sans pièces ni limites : **belote classique** et **coinche**, contre trois bots ou **en ligne entre amis**.

## Fonctionnalités
- Belote classique (carte retournée, deux tours d'enchères) et coinche (80 à 160, capot, coinche, surcoinche)
- Règles complètes : fournir, monter à l'atout, couper, surcouper, sous-couper, partenaire maître
- Annonces (tierce, cinquante, cent, carrés) et belote-rebelote
- Bots de trois niveaux : débutant, moyen, expert (simulation Monte-Carlo)
- Conseil, dernier pli, statistiques, score cible réglable, sons et animations
- Installable sur téléphone et jouable hors ligne (PWA)
- Jeu en ligne : tables à code de 4 lettres ou lien d'invitation, places libres tenues par des bots,
  reprise de la place après une coupure (un bot joue pendant l'absence). Le serveur arbitre la partie :
  chaque joueur ne reçoit que sa propre main.

## Jouer
Ouvrir `index.html` dans un navigateur, ou activer GitHub Pages
(Settings → Pages → Branch `main`, dossier `/ (root)`), puis ouvrir l'adresse sur le téléphone
et choisir « Ajouter à l'écran d'accueil ».

## Adresses
- Jeu complet (solo et en ligne) : https://atout-libre.onrender.com/
- Copie GitHub Pages : https://paul23jj.github.io/Belote/ (se connecte au même serveur)

## Jeu en ligne : mettre le serveur en ligne
Le serveur (`server/server.js`) sert aussi le jeu : une seule adresse suffit.

1. Créer un compte gratuit sur https://render.com et le relier à GitHub.
2. **New → Blueprint**, choisir ce dépôt : Render lit `render.yaml` et déploie.
3. Ouvrir l'adresse donnée (par exemple `https://atout-libre.onrender.com`), bouton **En ligne**.

L'offre gratuite de Render met le serveur en veille après 15 minutes sans joueur :
la première connexion peut alors prendre une minute.

Pour que la copie GitHub Pages joue aussi en ligne, mettre l'adresse du serveur dans `config.js` :
`window.ATOUT_SERVER = 'wss://atout-libre.onrender.com';`

En local : `npm install` puis `npm start`, et ouvrir http://localhost:8080.

## Structure
- `engine.js` : règles, scores et bots (sans interface, testable sous Node)
- `app.js` : interface
- `index.html` : page et styles
- `sw.js`, `manifest.webmanifest`, `icons/` : appli installable
- `test/sim.js` : tests des règles et parties bot contre bot (`node test/sim.js 1 30`)
- `server/server.js` : serveur de jeu en ligne (WebSocket) et fichiers du jeu
- `test/ui.js` : parties jouées dans un navigateur via Playwright
- `test/online.js` : test du jeu en ligne (tables, reconnexion, mains cachées)
- `test/ui-online.js` : deux navigateurs jouent ensemble
