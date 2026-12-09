# Plateforme C’est pas dohi

La vraie application, à côté du prototype statique du dossier parent. Lot 1 : **les incidents du quartier**, déclarés par les habitants, confirmés par leurs voisins, puis vérifiés et traités par la mairie. Lot 2 : **les alertes de la mairie** et **Vrai ou dohi** (les rumeurs vérifiées par la mairie, preuves à l’appui).

- **Application des habitants** (`/`), installable sur le téléphone (PWA) : la carte des incidents, la déclaration avec photo et position GPS, les boutons « Je confirme » et « Ce n’est plus là », le suivi de ses signalements, les alertes de la mairie (`/alertes`), Vrai ou dohi (`/verifier` : poser une question sur une rumeur, lire les verdicts et leurs preuves, partager la réponse sur WhatsApp), les notifications. Pas de SMS ni de mot de passe : le compte est créé sur le téléphone en un geste. Le numéro WhatsApp est facultatif, dans « Mon profil ».
- **Espace mairie** (`/admin`) : les incidents à traiter, la carte, le changement de statut avec message à l’habitant ou note interne, l’historique, la publication d’alertes (`/admin/alertes`, notifiées à chaque habitant puis diffusées sur WhatsApp), les réponses Vrai ou dohi (`/admin/rumeurs` : verdict, explication, preuves en PDF, photo ou lien), un bouton pour écrire à l’habitant sur WhatsApp s’il a laissé son numéro, et la gestion de l’équipe (comptes agent, maire, administrateur). Connexion par e-mail et mot de passe.

## Règles

- Un habitant déclare un incident : il est **à confirmer**.
- Trois voisins confirment (`CONFIRMATIONS_NEEDED` dans `src/lib/incidents.ts`) : il passe **confirmé**, en tête de liste dans l’espace mairie.
- Un agent le passe **vérifié**, **en cours**, **traité** ou **classé**. Chaque changement s’ajoute à l’historique, visible par les habitants sauf les notes internes.
- L’habitant est prévenu dans l’application (notifications) quand ses voisins confirment et quand la mairie répond. Ceux qui ont confirmé sont prévenus des réponses de la mairie.
- Le partage passe par WhatsApp avec des liens wa.me : le message est prêt, l’habitant choisit ses contacts et appuie sur Envoyer.
- On ne confirme pas son propre incident. Chaque habitant a une voix par incident et peut la changer.
- Une alerte publiée est notifiée à tous les habitants. Un agent la marque terminée quand c’est fini ; elle reste lisible.
- Une question Vrai ou dohi part **à vérifier**. Les voisins qui l’ont aussi entendue appuient sur « J’ai entendu ça aussi » : elle remonte dans la liste de la mairie. Quand la mairie répond **Vrai** ou **Dohi**, tous ceux qui ont demandé sont prévenus. Une question **classée** n’est visible que de celui qui l’a posée.
- Personne ne s’inscrit à l’espace mairie : les comptes sont créés par un administrateur. Un habitant ne peut pas changer son rôle.

## Technique

Next.js 16 (App Router, Server Actions), Better Auth (compte sans code pour les habitants, e-mail + mot de passe pour la mairie), Drizzle ORM sur Postgres (Neon), Leaflet et OpenStreetMap pour les cartes, Vercel Blob pour les photos.

## Démarrer

```bash
cd plateforme
npm install
cp .env.example .env.local      # puis remplir les valeurs
npm run db:migrate              # crée les tables
npm run seed                    # crée le premier compte administrateur
npm run seed -- --demo          # en plus : incidents, alertes, questions Vrai ou dohi et voisins de démonstration
npm run dev                     # http://localhost:3000 et http://localhost:3000/admin
```

## Neon

1. Créer un projet sur neon.tech (offre gratuite), région Europe.
2. Copier la chaîne de connexion dans `DATABASE_URL` (garder `?sslmode=require`).
3. `npm run db:migrate`, puis `npm run seed`.

## Déployer (Vercel)

1. Importer le dépôt, dossier racine `plateforme`.
2. Variables : `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (l’adresse publique), `NEXT_PUBLIC_MAP_CENTER`, `BLOB_READ_WRITE_TOKEN` (créer un store Blob dans le projet Vercel).
3. Mettre l’adresse obtenue dans les liens de démo de la présentation (`../index.html`, repère `TODO`).

## Reste à faire avant de vraies mairies

- **Comptes sans code** : un compte est lié au navigateur. Effacer ses données, c’est repartir de zéro, et quelqu’un de motivé peut voter plusieurs fois en changeant de navigateur. Les confirmations restent un signal, la vérification sur place par un agent fait foi.
- **Notifications push** : les notifications ne se voient qu’en ouvrant l’application. Des notifications push (Web Push, sans SMS) sont possibles ensuite.
- **Tuiles de carte** : les tuiles OpenStreetMap publiques conviennent à une démo, pas à un trafic réel. Prévoir un fournisseur (MapTiler, Stadia…) ou un serveur de tuiles.
- **Mode hors ligne** : l’application s’installe, mais une déclaration faite sans réseau n’est pas encore gardée pour un envoi plus tard.
- **Lots suivants** : alertes, Vrai ou dohi, points et récompenses, tableau du maire.
