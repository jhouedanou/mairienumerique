# mairienumerique

Prototype de **Zéro Dohi**, proposé par Big Five aux mairies de Côte d’Ivoire. La mairie prévient ses habitants, répond aux rumeurs avec des preuves, reçoit les signalements avec photo, et le maire voit chaque lundi ce qui bloque.

Toutes les données sont des données de démonstration. Les quartiers et les rues sont ceux de Koumassi ; les incidents, les messages, les arrêtés et les personnes sont inventés, et chaque faux document porte la mention « Exemple de démonstration ». Le logotype Zéro Dohi est provisoire.

## Ouvrir

Le site est statique : pas d’installation, pas de compilation. Ouvrez les fichiers dans un navigateur, en double-cliquant ou depuis n’importe quel serveur statique. Tout fonctionne hors ligne (polices et bibliothèques sont dans `assets/`).

| Page | Fichier | Pour qui |
|---|---|---|
| Présentation | `index.html` | Le maire et son cabinet : le problème, les trois parcours en démo vivante, les étapes, le budget |
| Planche des écrans | `ecrans/index.html` | L’équipe : les 17 écrans de l’app, leurs états (vide, chargement, erreur), l’espace agent et le tableau du maire |
| Application de l’habitant | `app/index.html` | Démo cliquable, sur téléphone ou sur ordinateur |
| Espace agent | `outils/agent.html` | Publier un message sur 3 canaux (application, WhatsApp, vocal), traiter les signalements |
| Tableau du maire | `outils/maire.html` | Ce qui bloque cette semaine, la carte, les rumeurs |

### Options d’adresse

- `app/index.html#/alerte` ouvre un écran précis. Les noms : `accueil`, `alerte`, `verifier`, `rumeur`, `signaler-1`, `signaler-2`, `signaler-3`, `envoye`, `suivi`, `agenda`, `moi`, `recompenses`, `quartiers`, `parrainer`, `sources`, `integrite`, `incidents`.
- `?etat=vide`, `?etat=chargement` ou `?etat=erreur` montre l’état d’une liste. Avec `?etat=erreur`, l’envoi d’un signalement échoue une fois, puis réussit.
- `?static=1` fige les animations (pour les captures).
- `?embed=1` adapte la page à un cadre (utilisé par la présentation et la planche).

## Plateforme

La vraie application (habitants en PWA et espace mairie) est dans `plateforme/` : Next.js, Neon, Better Auth. Voir `plateforme/README.md`.

## Fichiers

- `DESIGN.md` : la direction de design (couleurs, typographie, gestes, raisons de chaque choix).
- `assets/css/tokens.css` : les couleurs, polices et ombres, partagées par toutes les pages.
- `assets/css/deck.css`, `assets/js/deck.js` : la présentation. Le mouvement utilise GSAP et ScrollTrigger (dans `assets/vendor/`) ; le défilement reste celui du navigateur. Sans JavaScript, ou avec « réduire les animations », tout le contenu reste visible et le menu reste accessible sur téléphone. La page s’imprime en PDF avec tout son contenu.
- `app/` : l’application de l’habitant.
- `outils/` : l’espace agent et le tableau du maire.
- `ecrans/` : la planche des écrans.

## Statut

C’est une démo. Les durées affichées sont celles des étapes (premiers messages en 7 semaines : état des lieux 3 semaines, puis 4 semaines) ; la présentation n’annonce pas de durée totale. Le logotype et l’icône (`assets/img/icone.svg`, `icone-180.png`) sont provisoires.

## Mettre en ligne

Le site statique est le projet Vercel `mairienumerique` (racine du dépôt, `vercel.json`). Le dossier `.vercel` local pointe vers `cestpasdohi`, le projet de `plateforme/` : un `vercel deploy` lancé ici déploie la plateforme, pas ce site.
