# Runebrawl — règles du jeu

**Thème :** baston magique au corps à corps, dans une taverne ou dans la rue. Le choix du décor et sa traduction visuelle restent à préciser.

Ce document rassemble les règles validées pendant la conception. Il décrit le socle jouable visé; les effets particuliers et les arbitrages encore ouverts sont indiqués à la fin.

## 1. But de la partie

Deux joueurs composent chacun un deck de dix cartes, puis jouent sur une grille commune de 5 × 5 cases. La partie s'arrête quand le joueur actif, après ses effets de début de tour, ne peut poser aucune carte. Chaque joueur additionne la puissance actuelle des cartes de sa couleur présentes sur la grille. Les cartes neutres ne rapportent de points à personne. Le score le plus élevé gagne; une égalité est une partie nulle.

## 2. Decks et mise en place

- Chaque deck contient dix définitions de cartes distinctes. Les deux joueurs peuvent choisir les mêmes définitions; chaque choix constitue une instance distincte.
- Les vingt instances sont réunies dans un pool commun, rendues neutres, puis mélangées.
- Le premier joueur est tiré au sort et reçoit le bleu. L'autre reçoit le rouge.
- Cinq cartes du pool sont tirées pour former la rivière commune. La grille de 5 × 5 commence vide.
- Les cartes de la rivière sont disponibles aux deux joueurs. Une carte choisie et posée prend normalement la couleur du joueur actif.

## 3. Zones et état des cartes

Une instance peut se trouver dans le pool, la rivière, sur la grille ou au cimetière.

Le sens de circulation est **pool → rivière → grille → cimetière**. Lorsqu'une carte descend dans ce sens, elle conserve sa puissance et les modifications acquises. Lorsqu'elle remonte vers une zone précédente, elle perd ses modifications acquises et revient à sa puissance de base. Sa définition et son texte d'effet restent intacts.

Une carte remise du cimetière au pool redevient neutre et pourra être tirée dans la rivière. Une résurrection est une remontée du cimetière vers la grille : la règle générale remet la carte à sa puissance de base, et l'effet de résurrection définit sa couleur.

## 4. Puissance, couleurs et score

- Chaque définition de carte possède une puissance de base. Sa puissance actuelle peut ensuite être modifiée par des effets, y compris vers une valeur négative.
- Le score d'un joueur est la somme des puissances actuelles des cartes de sa couleur sur la grille. Une puissance négative est soustraite.
- Une carte neutre sur la grille n'ajoute de points à aucun joueur. Elle reste présente et peut être ciblée par des effets.
- Une modification de couleur transfère la contribution au score vers la nouvelle couleur. Une destruction retire la carte de la grille, libère sa case et retire sa puissance du score.

## 5. Couleur, alliés et ennemis

Il n'y a pas de contrôleur distinct de la couleur. La couleur actuelle d'une carte détermine son score et ses relations avec les autres cartes.

- **Alliée** : de la même couleur que la carte à l'origine de l'effet.
- **Ennemie** : d'une couleur différente.
- Les cartes neutres sont alliées aux cartes neutres et ennemies des cartes bleues ou rouges.
- La couleur est évaluée au moment où l'effet se résout.
- Les effets ne désignent pas des « cartes du joueur »; ils peuvent cibler des alliées, des ennemies, une couleur explicite ou toutes les cartes, selon leur définition.

Une carte jouée prend normalement la couleur du joueur actif. Si son effet la maintient neutre, elle reste neutre. Un effet qui crée une carte définit la couleur créée : par défaut, elle est celle de la carte qui porte l'effet; l'effet peut aussi préciser alliée, ennemie, neutre ou une couleur explicite. Par choix de conception, une carte qui reste neutre ne crée pas de carte ennemie.

## 6. Plateau et cibles

- À son tour, le joueur pose une carte de la rivière sur n'importe quelle case vide. Il n'y a pas de coût ou de restriction de placement défini à ce stade.
- Deux cases sont adjacentes si elles partagent un côté; les diagonales ne comptent pas.
- Un effet peut cibler des cartes ou des cases vides. Les cases vides peuvent notamment recevoir une carte créée par un effet.
- Une cible aléatoire est choisie à chances égales parmi les cibles éligibles. S'il n'y en a aucune, l'effet ne fait rien.
- Les tirages aléatoires sont effectués et enregistrés côté serveur.

## 7. Effets des cartes

Les effets appartiennent à deux familles :

- **Déclenchés** : ils se résolvent lorsqu'un événement donné survient, puis leurs modifications sont conservées selon la circulation de la carte.
- **Continues** : ils s'appliquent tant qu'une condition est vraie et sont recalculés après les changements pertinents de l'état. Un recalcul ne cumule pas une nouvelle fois le même bonus.

Les fenêtres de tour suivent cet ordre :

1. Le joueur actif pose une carte de la rivière sur une case vide; elle prend sa couleur normale.
2. Les effets déclenchés par le fait de jouer cette carte se résolvent.
3. Les effets de fin de tour se résolvent, avant le changement de joueur. Une carte créée pendant le tour déclenche également son effet de fin de tour pendant ce même tour.
4. Le joueur actif change.
5. Une carte est normalement tirée du pool vers la rivière, si le pool n'est pas vide.
6. Les effets de début de tour se résolvent, après ce tirage et avant la pose.
7. Le jeu vérifie que le joueur actif peut poser une carte.

Dans la version 1 du moteur, plusieurs cartes déclenchées dans une même fenêtre sont résolues dans l'ordre des cases (de gauche à droite, puis de haut en bas); les effets d'une carte suivent l'ordre de sa définition. Un effet qui crée ou détruit une carte résout immédiatement les déclencheurs de cette carte avant de reprendre l'effet appelant. Une action est limitée à 100 résolutions d'effet pour interrompre une chaîne infinie.

Au début de la partie, les cinq cartes initiales sont tirées avant les effets de début de tour du premier joueur. « À chaque fin de tour » s'applique à la fin des tours des deux joueurs.

Un effet de destruction déplace la carte au cimetière et libère sa case, puis résout son propre effet « lorsqu'elle est détruite ». Cet effet conserve la couleur précédente et la case d'origine comme contexte; il peut donc cibler la case libérée ou les emplacements adjacents. Aucun déclencheur général « lorsqu'une carte quelconque est détruite » ni aucun combat ne sont définis dans ce socle.

Un effet « avant sa destruction » peut remplacer le KO si la carte quitte sa case pendant cette fenêtre; sinon elle est détruite normalement. Un effet « avant un changement d'équipe » peut empêcher ce changement et appliquer son remplacement. Un effet qui réagit à une amélioration se résout pour chaque bonus positif permanent avant qu'il soit appliqué. Les effets de transformation choisissent uniformément parmi les définitions admissibles; ils gardent l'instance, la couleur et la case, puis remplacent sa puissance de base. Les effets qui déplacent une carte à la réserve la remettent dans le pool, la rendent neutre et réinitialisent sa puissance.

Une carte créée sur la grille est une nouvelle instance d'une définition nommée par l'effet. Elle ne vient pas du pool initial, n'est pas considérée comme jouée et ne déclenche pas « lorsqu'elle est jouée ». Un effet « lorsqu'elle est créée » peut s'appliquer si la carte en possède un.

## 8. Rivière et pool

- Après les effets de fin de tour et le changement de joueur, le remplacement normal ajoute une carte du pool à la rivière, si possible. Les effets qui ajoutent ou retirent des cartes peuvent faire varier le nombre de cartes disponibles.
- Ajouter une carte existante à la rivière consiste à la tirer du pool; si le pool est vide, l'opération ne fait rien.
- Créer une carte directement dans la rivière consiste à créer une nouvelle instance d'une définition nommée par l'effet. Elle est neutre et disponible pour être jouée; elle n'est pas considérée comme jouée tant qu'un joueur ne la pose pas.
- Une carte retirée de la rivière par un effet va au cimetière.
- **Renouveler la rivière** remet toutes ses cartes dans le pool, mélange celui-ci, puis tire jusqu'à cinq cartes. Si le pool en contient moins de cinq, la rivière reste plus petite.
- Une carte remontée du cimetière rejoint d'abord le pool, sauf si un effet définit explicitement une autre destination. Sa puissance et ses modifications acquises sont réinitialisées lorsqu'elle remonte.

## 9. Fin de partie

Après le tirage normal et les effets de début de tour, si le joueur actif n'a aucune pose légale — parce que la rivière est vide ou parce qu'il n'y a plus de case vide — la partie s'arrête. Le score est calculé dans l'état final du plateau. Le score supérieur gagne; une égalité est une partie nulle.

## 10. Modèle technique des cartes

Les définitions de cartes sont écrites dans le code, séparées du moteur et regroupées en fichiers JSON par catégorie dans `src/game/cards/`. Une définition porte au minimum un identifiant, un nom, une puissance de base et une liste d'effets. Chaque effet déclare son déclencheur ou sa condition continue, sa cible, son opération et ses paramètres. Les opérations sont interprétées par un moteur commun; les effets ne sont pas codés individuellement dans la logique du moteur.

L'instance de carte en partie porte son état courant, dont la zone, la couleur et la puissance actuelle. Le serveur valide les actions, effectue les tirages et résout les effets; le client affiche l'état reçu.

## 11. Portée du moteur version 1

Le moteur version 1 utilise le catalogue courant de 19 cartes, réparties par catégorie dans des fichiers séparés, ainsi que les fenêtres décrites ci-dessus et un vocabulaire générique d'effets : modification de puissance, changement ou échange de couleur, destruction et remplacement de KO, transformation, création dans la rivière ou sur le plateau, tirage, défausse vers le cimetière, retour au pool et résurrection. Les cibles comprennent soi-même, les alliées/ennemies, les cartes adjacentes, la carte adjacente la plus faible, les animaux et des cartes aléatoires de certaines zones.

Les choix encore ouverts (par exemple des coûts de pose, des diagonales ou d'autres zones) ne font pas partie du socle. Le moteur pur est dans `src/game/engine.ts`; les données et le contrat de contribution sont décrits dans `docs/architecture-moteur.md`.

Le moteur pur n'est pas encore branché à la persistance des parties. Les RPC multijoueur actuels enregistrent les coups mais ne recalculent pas l'état avec cet interpréteur. Avant d'utiliser ce moteur pour des parties en ligne, il faut exécuter la résolution côté serveur et y persister l'état validé; le client ne doit jamais être l'autorité du plateau ou du score.
