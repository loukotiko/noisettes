# Runebrawl

Jeu de cartes en ligne, multijoueur et au tour par tour : une baston magique au corps à corps, dans une taverne ou dans la rue. L'objectif produit est de permettre aux joueurs de parcourir un catalogue, composer un deck, rejoindre une table et jouer une partie dont les coups sont validés côté serveur.

## État du produit

Le dépôt est en cours de construction et n'est pas encore jouable de bout en bout. L'authentification Google, la création et la jonction d'une table à deux joueurs, le catalogue public, la création/sauvegarde de decks de dix cartes et le choix d'un deck à la création ou à la jonction sont implémentés. La salle de partie affiche le code et les decks des deux joueurs; elle ne propose pas encore de plateau ni d'actions de jeu. Le socle des règles est documenté dans [docs/regles-du-jeu.md](docs/regles-du-jeu.md); le moteur, le plateau et la validation complète des coups restent à implémenter. La migration de persistance des decks n'a pas encore été vérifiée sur une base PostgreSQL locale.

Les tests E2E existants décrivent plusieurs attentes de lobby et de deck : deux joueurs par table, un code de jonction et un deck de dix cartes distinctes. Ils ne couvrent pas encore le moteur décrit dans la spécification.

## Architecture cible

- **Client** : React, TypeScript et Vite, déployé sur Netlify.
- **Organisation** : `src/App.tsx` compose les routes; `src/features/` contient les fonctionnalités (`auth`, `home`, `matches`, `catalogue`, `decks`, puis `game`); `src/lib/` contient les intégrations partagées comme le client Supabase.
- **Identité** : Google OAuth via Supabase Auth.
- **Données** : PostgreSQL Supabase, avec RLS sur les tables exposées.
- **Règles** : les fonctions serveur autorisent les actions, vérifient les tours et maintiennent un état de partie cohérent. Le navigateur ne doit pas être une autorité de jeu.
- **Synchronisation** : Supabase Realtime signale les changements autorisés; les clients affichent l'état reçu et ne décident pas eux-mêmes de la validité d'un coup.
- **Tests** : Playwright couvre les parcours navigateur et les scénarios à plusieurs joueurs. Les tests actuels mockent Supabase; des vérifications séparées devront couvrir les politiques RLS et l'intégration Realtime réelle.

La fonction `play_move` actuelle ne valide pas encore les règles propres au jeu. Le gameplay ne peut pas être considéré comme sécurisé ou terminé avant l'implémentation serveur de la spécification et l'ajout de ses tests. Les détails d'enchaînement des effets et l'équilibrage restent à préciser.

## Démarrage local

1. Crée un projet Supabase et configure le fournisseur Google dans Auth > Providers. Renseigne les identifiants OAuth Google et autorise les URL de redirection locale et de production dans Auth > URL Configuration.
2. Copie `.env.example` vers `.env.local`, puis renseigne `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` avec les valeurs publiques du projet. Ne mets jamais une clé `service_role` dans le client.
3. Applique les migrations avec la CLI Supabase (`supabase link` puis `supabase db push`) ou exécute dans l'ordre `supabase/migrations/20261210000100_multiplayer.sql`, `supabase/migrations/20261210000200_cards_catalogue.sql` puis `supabase/migrations/20261210132751_create_decks.sql` dans le SQL Editor.
4. Dans les réglages Data API du projet, vérifie que la Data API est activée et que le schéma `public` est exposé. Les migrations accordent les droits minimaux et activent RLS sur les tables concernées.
5. Lance `npm run dev`.

Les clés Vite préfixées par `VITE_` sont intégrées au JavaScript public. La sécurité repose sur les politiques RLS et les fonctions SQL, pas sur le secret des variables du navigateur.

## Vérification

- `npm run build` vérifie TypeScript et produit le build.
- `npm run test:e2e` lance les tests Playwright.

Les tests catalogue/deck attendent `PLAYWRIGHT_CATALOG_JSON`, un tableau JSON d'au moins dix cartes avec les champs `id`, `name`, `imageUrl` et `description`. Les E2E ne vérifient pas à eux seuls la sécurité du projet Supabase réel.

Les scénarios E2E couvrent notamment l'accueil, la création d'une table, la jonction avec sélection du deck, l'affichage des deux joueurs dans la salle et le refus d'un troisième joueur. Ces tests mockent Supabase; ils ne valident pas encore la migration sur PostgreSQL, les politiques RLS ni Realtime sur un projet réel. Configure `PLAYWRIGHT_CATALOG_JSON` selon les indications ci-dessus pour lancer les parcours catalogue et deck.

## Déploiement Netlify

Importe le dépôt dans Netlify. `netlify.toml` configure `npm run build` et le dossier `dist`. Ajoute `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans les variables d'environnement du site, puis déclenche un déploiement. Ajoute le domaine Netlify aux URL autorisées dans Supabase Auth.

Vérifie les quotas et conditions des offres Netlify et Supabase avant un lancement public. Cette architecture vise un jeu au tour par tour, pas un jeu d'action nécessitant une simulation serveur à faible latence.
