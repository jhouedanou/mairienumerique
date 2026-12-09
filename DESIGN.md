# ZÉRO DOHI · direction de design

Source : le deck « Mairie numérique » (Big Five), la référence babivibes.com (captures envoyées), et les réponses du porteur du projet.

## Lecture

- **Présentation** (`index.html`) : pitch pour des maires et des agents de mairie ivoiriens, dans la famille Babi Vibes de Big Five. Fond encre, un accent fort, démos vivantes intégrées. **ENERGY 3 / RHYTHM 3 / MOTION 3.**
- **App habitant** (`app/`) : outil civique pour tous les habitants, y compris ceux qui lisent peu. Clair, gros, calme. **ENERGY 2 / RHYTHM 2 / MOTION 2.**
- **Outils mairie** (`outils/`) : console agent et tableau du maire, sur ordinateur. **ENERGY 1 / RHYTHM 2 / MOTION 1.**

## Identité

- **Motif d'identité : le tampon.** « DOHI » (faux) en rouge, « VRAI » en vert, « on vérifie » en encre. Le nom du produit est un verdict, donc le verdict est le geste visuel. On le trouve dans l'app, sur le tableau du maire et dans la présentation.
- **Logotype provisoire.** « zéro dohi » est composé en Bricolage, avec « dohi » barré. Il n'y a pas de logo final. Chaque page le dit.
- **Big Five** apparaît seulement en signature (« by BigFive », logo en pied de page), avec ses couleurs à lui.

## Couleurs

Chaque couleur a un seul rôle.

| Jeton | Valeur | Rôle (une ligne) |
| --- | --- | --- |
| `--encre` | `#15112b` | Texte et fonds sombres. Un noir teinté violet, qui garde un lien avec Big Five sans utiliser son dégradé. |
| `--papier` | `#f6f1e6` | Fond de l'app. Un papier chaud, comme un registre de mairie, et moins dur qu'un blanc pur au soleil. |
| `--orange` | `#ff6b1a` | Alerte et urgence. C'est l'orange du drapeau ivoirien, une couleur que tout le monde connaît. |
| `--vert` | `#00874f` | Action et « vrai ». C'est le vert du drapeau. Il sert aux boutons principaux et aux faits vérifiés. |
| `--rouge` | `#d92d20` | Le tampon DOHI, et ce qui bloque : route fermée, retard, erreur. Jamais pour décorer, pour que « faux » et « bloqué » se voient tout de suite. |
| `--lagune` | `#9fd0dc` | L'eau sur les cartes et le type « inondation ». |

Le violet et le bleu Big Five (`--violet`, `--bleu`) restent réservés au logo Big Five. Aucun dégradé dans l'interface.

**Couleurs de données (tableau du maire seulement).** `--c-ordures #d9560b`, `--c-pannes #a8487f`, `--c-inondation #1a80b0`. Elles servent aux repères de la carte, jamais aux boutons. Vérifiées avec le validateur dataviz, toutes paires comprises, pour les daltoniens (écart le plus faible 8,3). Chaque type a aussi sa forme (rond, carré, grand rond), donc la couleur n'est jamais le seul indice.

## Typographie

| Police | Raison (une ligne) |
| --- | --- |
| **Bricolage Grotesque** (titres) | Une grotesque expressive et un peu serrée. Elle donne une voix forte en titre, proche de la famille Babi Vibes, et reste lisible en français. |
| **Instrument Sans** (texte) | Un texte net, avec de bons chiffres et de bons accents, lisible en petit sur des téléphones d'entrée de gamme. |
| **JetBrains Mono** (traces) | Seulement pour les numéros de ticket, les heures et les références d'arrêté. C'est la voix du reçu : on peut la recopier au guichet. |

Pas de libellés en capitales espacées. Les libellés utilisent la police de texte, en casse normale, et un cran plus petits.

## Mise en page

- **App** : une colonne, un seul point focal par écran (l'alerte, le verdict, le bouton photo). La barre d'onglets du bas a un bouton central « Signaler », parce que c'est l'action qui rapporte le plus à la mairie.
- **Icônes + mots** : chaque icône a un libellé, pour les personnes qui lisent peu. Les icônes sont dessinées pour le sujet (caniveau, ordures, route, lampadaire, marché, école).
- **Flèches** : seulement dans les parcours en étapes (signaler 1, 2, 3). Pas de flèche décorative sur les boutons.
- **Présentation** : les sections changent de composition (texte seul, démo en direct, carte, frise, tableau du budget). Elle suit le récit du deck : problème, preuve, trois parcours, garanties, mise en route.

## Mouvement

- **App** : transitions d'écran courtes (glissement dans un parcours, fondu entre onglets), le coup de tampon sur un verdict, les chiffres qui montent sur « Moi ». Tout s'arrête avec `prefers-reduced-motion`.
- **Présentation** : défilement natif du navigateur, pas de section épinglée. Une seule animation par section (le tampon, les barres, le compteur, la ligne des étapes) ; les titres et les listes ne bougent pas. L’ouverture dure moins de 2,5 s. Le contenu reste visible sans JavaScript.
- Aucune boucle sans fin. Les pulsations de la carte s'arrêtent après quelques tours.

## Données

- Les chiffres de la présentation viennent du deck, et leur source est affichée.
- Les chiffres de l'app et des outils sont des **données de démonstration**. Chaque écran l'indique (« Démo · données fictives »).
- Les quartiers et les rues sont ceux de Koumassi. Ce qui s’y passe est inventé : chaque faux document, compteur ou rumeur porte la mention « Exemple de démonstration », et aucune rumeur alarmante n’est attachée à une vraie rue.
- Le bouton « Prendre rendez-vous » mène à la section « Pour commencer ». Le contact réel reste à fournir (`TODO` dans le code).
