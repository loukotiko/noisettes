---
name: architecture-quality
description: Revoir ou faire évoluer l'architecture d'un dépôt en évaluant sa structure, ses interfaces, sa lisibilité, sa maintenabilité, sa pérennité et sa simplicité.
---

# Qualité d'architecture

Utiliser ce skill pour les revues d'architecture, les refactorisations, les changements de structure ou lorsqu'une demande porte sur la qualité à long terme du code. Pour les petits correctifs isolés, appliquer ces principes sans lancer une refonte.

## Critères de conception

- **Structure** : respecter les responsabilités et dépendances visibles dans le dépôt. Garder les dépendances orientées vers les règles de domaine; placer les intégrations externes derrière les modules qui en sont propriétaires. Une fonctionnalité ne dépend pas des fichiers internes d'une autre fonctionnalité : elle passe par son `index.ts` public.
- **Interfaces et seams** : concevoir des interfaces petites qui cachent un comportement utile. Utiliser le vocabulaire du [skill de conception de modules](../codebase-design/SKILL.md) : module, interface, profondeur, seam et adapter. Ne créer une seam ou un adapter que si une variation ou un second adapter est réel.
- **Lisibilité** : privilégier un flux de contrôle direct, des noms qui expriment le domaine, des types explicites et des erreurs compréhensibles. Éviter les abstractions triviales, les conversions de type non vérifiées et la duplication de règles métier.
- **Maintenabilité** : garder chaque règle métier à un endroit identifiable. Valider les données aux frontières, contrôler explicitement les effets de bord, les erreurs, les courses asynchrones et les invariants. Les tests doivent exprimer les comportements attendus plutôt que figer les détails privés.
- **Pérennité** : versionner les formats persistés lorsqu'une évolution peut rendre les anciens états incompatibles. Définir clairement la source de vérité pour les données partagées entre client et serveur. Vérifier les contrats des bibliothèques et services externes avant de dépendre d'un comportement susceptible d'évoluer.
- **Simplicité** : choisir la plus petite structure qui répond au besoin présent et aux contraintes annoncées. Ne pas ajouter de couche, de framework interne, de dépendance, de cache, de mécanisme de version ou de point d'extension hypothétique sans coût ou risque concret à résoudre.

## Repères Runebrawl

- `src/App.tsx` compose les routes; `src/features/<feature>/` possède les parcours et contrats de chaque fonctionnalité.
- Les fonctionnalités exposent leurs usages partagés par `index.ts`; leurs pages restent composées par `src/App.tsx`.
- `src/game/` contient le domaine sérialisable et le moteur pur. Il n'importe ni React, ni Supabase, ni navigateur, ni I/O.
- `src/lib/supabase.ts` est l'unique propriétaire de la création du client et de sa configuration. Les règles d'autorisation restent contrôlées côté serveur; l'interface ne constitue pas une barrière de sécurité.
- Le catalogue déclare les données; le moteur interprète les opérations génériques. Ne coder aucune règle conditionnée par un identifiant de carte.
- Lire `docs/regles-du-jeu.md` et `docs/architecture-moteur.md` avant de modifier les règles du jeu.

## Revue et validation

1. Tracer les appels depuis l'interface jusqu'aux règles métier et aux adaptateurs. Relever les sources de vérité, les dépendances traversant les fonctionnalités et les interfaces que les appelants doivent connaître.
2. Distinguer les défauts observés des préférences de style. Prioriser les risques de correction, de sécurité, de perte de données et de blocage d'évolution; ne pas transformer une préférence en refactorisation obligatoire.
3. Proposer le changement le plus petit qui améliore la profondeur, la localité ou la testabilité sans dupliquer l'état ni introduire un framework interne.
4. Tester les résultats visibles à travers l'interface du module. Ajouter ou adapter un test architectural seulement pour un invariant durable qui pourrait régresser; éviter les tests basés sur des expressions régulières de style, des noms arbitraires ou des limites de lignes.
5. Exécuter `npm run test:architecture`, les tests comportementaux concernés et `npm run build`. Mentionner clairement les vérifications impossibles et leurs causes.
