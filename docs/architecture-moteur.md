# Architecture du moteur Runebrawl

## Modules

- `src/game/types.ts` définit l’état sérialisable, les événements et le vocabulaire typé des effets.
- `src/game/cards/` contient le catalogue déclaratif, réparti en fichiers JSON par catégorie. Les définitions n’y contiennent que l’identité, la puissance de base, le texte et des effets de données; `src/game/cards.ts` les rassemble.
- `src/game/cards.ts` expose le catalogue et sa recherche par identifiant.
- `src/game/engine.ts` est l’interpréteur pur : il valide les actions, applique les règles, choisit les cibles aléatoires et retourne le nouvel état.

Le moteur ne dépend ni de React ni de Supabase. L’état ne contient que des valeurs JSON, ce qui le rend sérialisable pour une sauvegarde et une réplication ultérieures. Il transporte une version de règles et une version de catalogue; les adaptateurs doivent refuser un état dont ils ne connaissent pas les versions. Toute source d’aléatoire est injectable; le défaut `Math.random` convient aux aperçus locaux, tandis qu’une partie en ligne doit fournir des tirages exécutés côté serveur.

## Règles couvertes

- Plateau orthogonal de 5 × 5, decks de dix définitions distinctes et rivière commune initiale de cinq cartes.
- Instance unique par carte, circulation pool → rivière → plateau → cimetière, couleurs neutres/bleu/rouge et score par puissance actuelle.
- Fenêtres `played`, `turn_start`, `turn_end`, `destroying`, `destroyed`, `created`, `continuous`, `color_change_attempt` et `power_modified`.
- Interprétation générique des déplacements, transformations et réactions de remplacement. Les opérations restent déclarées dans les données des cartes; aucun identifiant de carte n'est utilisé par l'interpréteur.
- Auras recalculées depuis la puissance de base et les changements permanents; un recalcul ne cumule donc jamais une aura.
- Résolution des effets séquentielle dans l’ordre des cartes du plateau puis dans l’ordre déclaré. Une limite par action protège contre les chaînes infinies.
- Partie terminée après les effets de début de tour si aucune carte ne peut être posée; les scores finaux déterminent le vainqueur ou une égalité.

Les choix encore à définir par le design (par exemple des coûts de pose, des diagonales ou de nouvelles zones) ne doivent pas être ajoutés implicitement au moteur.

## Ajouter une carte

Ajouter une entrée au fichier JSON de sa catégorie dans `cards/` avec un identifiant stable, une puissance de base et un texte d’effet exact. N’utiliser que les déclencheurs, opérations, sélecteurs et relations décrits dans `types.ts`. Si une nouvelle capacité est nécessaire, ajouter son type puis l’interpréter une seule fois dans `engine.ts`; ne pas ajouter de branche spéciale liée à l’identifiant d’une carte.

## Limite de déploiement

Le moteur et son catalogue constituent la simulation métier. La fonction Edge `game` l'exécute pour initialiser et résoudre les parties. L'état complet, y compris le pool et les decks, est conservé dans `app_private.match_game_states`; les réponses client ne contiennent qu'une projection publique. La fonction de commit compare l'état attendu sous verrou de ligne, enregistre le coup et met à jour le tour dans une transaction. Ne jamais utiliser un état calculé dans le navigateur comme autorité du plateau ou du score.
