# Atout Libre

Jeu de belote gratuit, sans pièces ni limites : **belote classique** et **coinche** contre trois bots.

## Fonctionnalités
- Belote classique (carte retournée, deux tours d'enchères) et coinche (80 à 160, capot, coinche, surcoinche)
- Règles complètes : fournir, monter à l'atout, couper, surcouper, sous-couper, partenaire maître
- Annonces (tierce, cinquante, cent, carrés) et belote-rebelote
- Bots de trois niveaux : débutant, moyen, expert (simulation Monte-Carlo)
- Conseil, dernier pli, statistiques, score cible réglable, sons et animations
- Installable sur téléphone et jouable hors ligne (PWA)

## Jouer
Ouvrir `index.html` dans un navigateur, ou activer GitHub Pages
(Settings → Pages → Branch `main`, dossier `/ (root)`), puis ouvrir l'adresse sur le téléphone
et choisir « Ajouter à l'écran d'accueil ».

## Structure
- `engine.js` : règles, scores et bots (sans interface, testable sous Node)
- `app.js` : interface
- `index.html` : page et styles
- `sw.js`, `manifest.webmanifest`, `icons/` : appli installable
- `test/sim.js` : tests des règles et parties bot contre bot (`node test/sim.js 1 30`)
- `test/ui.js` : parties jouées dans un navigateur via Playwright
