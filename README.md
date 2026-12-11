# Runebrawl

Jeu de cartes en ligne, multijoueur et au tour par tour : une baston magique au corps à corps, dans une taverne ou dans la rue. L'objectif produit est de permettre aux joueurs de parcourir un catalogue, composer un deck, rejoindre une table et jouer une partie dont les coups sont validés côté serveur.

## État du produit

Le parcours d'une partie à deux joueurs est implémenté : après la jonction du second joueur, une fonction Edge initialise le moteur, tire au sort le premier joueur et valide chaque coup côté serveur. Les clients reçoivent uniquement la projection publique du plateau; la pioche et les decks complets restent dans l'état privé en base. Le moteur de règles pur est dans `src/game`; les définitions sont réparties par catégorie dans `src/game/cards/` et les illustrations générées sont dans `public/cards/`.

Les tests E2E existants décrivent plusieurs attentes de lobby et de deck : deux joueurs par table, un code de jonction et un deck de dix cartes distinctes. Ils ne couvrent pas encore le moteur décrit dans la spécification.

## Architecture cible

- **Client** : React, TypeScript et Vite, déployé sur Netlify.
- **Organisation** : `src/App.tsx` compose les routes; `src/features/` contient les fonctionnalités (`auth`, `home`, `matches`, `catalogue`, `decks`, puis `game`); `src/lib/` contient les intégrations partagées comme le client Supabase.
- **Identité** : Google OAuth via Supabase Auth.
- **Données** : PostgreSQL Supabase, avec RLS sur les tables exposées.
- **Règles** : les fonctions serveur autorisent les actions, vérifient les tours et maintiennent un état de partie cohérent. Le navigateur ne doit pas être une autorité de jeu.
- **Synchronisation** : Supabase Realtime signale les changements autorisés; les clients affichent l'état reçu et ne décident pas eux-mêmes de la validité d'un coup.
- **Tests** : Playwright couvre les parcours navigateur et les scénarios à plusieurs joueurs. Les tests actuels mockent Supabase; des vérifications séparées devront couvrir les politiques RLS et l'intégration Realtime réelle.

La nouvelle migration `20261211120000_synchronized_gameplay.sql` et la fonction `game` doivent être appliquées et déployées sur le projet Supabase pour activer le parcours en ligne. L'ancienne RPC `play_move` est révoquée; les transitions passent par le serveur qui exécute `src/game/engine.ts` et valide atomiquement l'état attendu avant de persister un coup.

## Démarrage local

1. Crée un projet Supabase et configure le fournisseur Google dans Auth > Providers. Renseigne les identifiants OAuth Google et autorise les URL de redirection locale et de production dans Auth > URL Configuration.
2. Copie `.env.example` vers `.env.local`, puis renseigne `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` avec les valeurs publiques du projet. Ne mets jamais une clé `service_role` dans le client.
3. Applique les migrations avec la CLI Supabase (`supabase link` puis `supabase db push`) ou exécute les fichiers `supabase/migrations/*.sql` dans l'ordre de leur nom. La migration `20261210163938_use_file_card_catalogue.sql` retire la dépendance des decks aux lignes de cartes en base; elle ne copie aucun catalogue dans Supabase.
4. Déploie la fonction Edge `game` (`supabase functions deploy game --use-api`) depuis un CLI Supabase récent capable de regrouper les imports locaux depuis `src/game/`.
5. Dans les réglages Data API du projet, vérifie que la Data API est activée et que le schéma `public` est exposé. Les migrations accordent les droits minimaux et activent RLS sur les tables concernées.
6. Lance `npm run dev`.

Les illustrations carrées avec emoji sont générées depuis `src/game/cards/` avec `npm run generate:card-art`.

Les clés Vite préfixées par `VITE_` sont intégrées au JavaScript public. La sécurité repose sur les politiques RLS et les fonctions SQL, pas sur le secret des variables du navigateur.

## Vérification

- `npm run build` vérifie TypeScript et produit le build.
- `npm run test:architecture` vérifie les dépendances entre modules, l'absence de cycles et les invariants de structure.
- `npm run test:unit` lance les tests unitaires et architecturaux.
- `npm run test:e2e` lance les tests Playwright.

Les tests catalogue/deck attendent `PLAYWRIGHT_CATALOG_JSON`, un tableau JSON d'au moins dix cartes avec les champs `id`, `name`, `imageUrl` et `description`. Les E2E ne vérifient pas à eux seuls la sécurité du projet Supabase réel.

Les scénarios E2E couvrent notamment l'accueil, la création d'une table, la jonction avec sélection du deck, l'affichage des deux joueurs dans la salle et le refus d'un troisième joueur. Ces tests mockent Supabase; ils ne valident pas encore la migration sur PostgreSQL, les politiques RLS ni Realtime sur un projet réel. Configure `PLAYWRIGHT_CATALOG_JSON` selon les indications ci-dessus pour lancer les parcours catalogue et deck.

## Déploiement Netlify

Importe le dépôt dans Netlify. `netlify.toml` configure `npm run build` et le dossier `dist`. Ajoute `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans les variables d'environnement du site, puis déclenche un déploiement. Ajoute le domaine Netlify aux URL autorisées dans Supabase Auth.

Vérifie les quotas et conditions des offres Netlify et Supabase avant un lancement public. Cette architecture vise un jeu au tour par tour, pas un jeu d'action nécessitant une simulation serveur à faible latence.
