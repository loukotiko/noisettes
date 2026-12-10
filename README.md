# Tour de jeu

Squelette d'un jeu web multijoueur au tour par tour.

## Architecture

- **Client** : Vite + TypeScript, publié sur Netlify.
- **Identité** : sessions anonymes Supabase Auth; active le fournisseur Anonymous dans les réglages Auth du projet.
- **Données** : PostgreSQL Supabase; les tables sont protégées par RLS.
- **Règles de partie** : fonctions PostgreSQL `create_match`, `join_match` et `play_move`. Le navigateur ne peut pas écrire directement dans les tables.
- **Synchronisation** : Supabase Realtime diffuse les mises à jour de la table `matches` et des coups.

Le squelette fournit le lobby, l'ouverture et la jonction d'une table. Le format des coups reste propre au jeu à construire. Les règles qui valident un coup doivent être ajoutées à `play_move` avant de considérer le gameplay comme fiable.

## Démarrage local

1. Crée un projet Supabase et active l'authentification anonyme.
2. Copie `.env.example` vers `.env.local`, puis renseigne l'URL du projet et sa clé publique (anon/publishable). Ne mets jamais une clé `service_role` dans le client.
3. Applique la migration avec la CLI Supabase (`supabase link` puis `supabase db push`) ou exécute `supabase/migrations/20261210000100_multiplayer.sql` dans le SQL Editor.
4. Lance `npm run dev`.

Les clés Vite préfixées par `VITE_` sont intégrées au JavaScript public. La sécurité repose sur les politiques RLS et les fonctions SQL, pas sur le secret des variables du navigateur.

## Déploiement Netlify

Importe le dépôt dans Netlify. `netlify.toml` configure déjà `npm run build` et le dossier `dist`. Ajoute `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans les variables d'environnement du site, puis déclenche un nouveau déploiement. Ajoute aussi le domaine Netlify à la liste des URL autorisées dans Supabase Auth.

Netlify et Supabase proposent des paliers gratuits dont les quotas, conditions d'inactivité et limites évoluent. Vérifie les tarifs en vigueur avant un lancement public. Ce modèle convient à un jeu au tour par tour, pas à un jeu d'action nécessitant une simulation serveur à faible latence.

## Commandes

- `npm run dev` : serveur local.
- `npm run build` : vérification TypeScript et build de production.
- `npm run preview` : aperçu local du build.
