# Instructions d'interface de jeu

Pour toute création ou modification de l'interface d'un jeu, applique ces règles :

- Implémente uniquement les écrans, éléments visuels, contrôles, interactions et comportements que l'utilisateur a explicitement décrits. N'ajoute pas de décoration, contenu, navigation, animation, fonctionnalité ou texte d'aide de ta propre initiative.
- Si une exigence laisse plusieurs choix d'UI/UX possibles, pose une question concise et attends la réponse avant de choisir ou de coder.
- Fais valider chaque partie de l'UI/UX avant son implémentation : présente séparément chaque écran, section ou interaction prévue et attends un accord explicite. N'implémente pas plusieurs parties non validées dans le même lot.
- Après validation, reste strictement dans le périmètre approuvé. Demande un nouvel accord avant toute extension ou embellissement.
- Une amélioration visuelle ne justifie pas l'ajout d'un élément ou d'un comportement qui n'a pas été demandé.

# Workflow SDD

Pour les fonctionnalités décrites par l'utilisateur sous forme de user stories, travaille en Specification-Driven Development (SDD) et respecte cet ordre :

1. Attribue à chaque user story un identifiant unique et séquentiel (`US-001`, `US-002`, etc.). Conserve ces identifiants dans les scénarios, tests E2E, plans et étapes d'implémentation associés. Transforme les user stories en scénarios et tests end-to-end (E2E), puis présente les tests proposés à l'utilisateur. N'applique aucun changement au code de production avant leur validation explicite.
2. Après validation des tests E2E, prépare un plan d'implémentation découpé en étapes courtes et vérifiables. Présente le plan et attends sa validation avant de modifier le code.
3. Traite une seule étape du plan à la fois. Avant chaque étape, présente précisément le changement de code prévu et attends l'accord explicite de l'utilisateur.
4. Après approbation, applique uniquement l'étape validée, exécute les vérifications pertinentes et présente le résultat avant de demander l'approbation de l'étape suivante.
5. Ne passe jamais à l'étape suivante sans validation; ne regroupe pas plusieurs étapes dans une même modification et ne réalise pas de changements hors plan sans nouvel accord.

Si une user story, un test, le plan ou une étape manque de précision, pose une question et attends la réponse avant de continuer. Utilise le framework E2E déjà présent dans le projet; s'il n'y en a pas, propose un choix et obtiens l'accord avant d'en installer ou configurer un.
