# ADR-005 : builder de workflows en liste d'étapes

- Statut : Acceptée
- Date / Sprint : décision prise le 02/12/2026, consignée le 26/12/2026, milestone Final
- Auteur(s) : Florent
- Tâches : WB1 de [WEB_CLIENT.md](../../Frontend/tasks/WEB_CLIENT.md), AD-4 de [FEATURE.md](../../features/FEATURE.md)

## Pourquoi cet ADR

Le sujet laisse la forme du builder libre mais exige qu'elle soit justifiée. Elle détermine la façon d'atteindre WCAG AA sur l'écran le plus complexe du produit et les dépendances du client web.

## Besoin

Construire, entièrement au clavier, un workflow fait d'un trigger, d'une chaîne de réactions de longueur non bornée et d'au plus une condition à deux branches, et insérer dans les paramètres des données `{{ nœud.clé }}` venant des nœuds antérieurs.

## Alternatives considérées

| Forme | Pourquoi elle n'est pas retenue **pour ce projet** |
|---|---|
| Canvas (React Flow ou Vue Flow) | Lisible pour la condition, mais il faut dézoomer à 0,22 pour afficher 25 réactions (libellés de moins de 3 px), la liaison des nœuds à la souris n'a pas d'équivalent clavier, et quatre problèmes ont dû être corrigés dans le prototype (disposition, sélection, recadrage, attribution) |
| Assistant à formulaire | Non prototypé. Adapté à une AREA simple, mais peu adapté à un workflow long avec condition et données entre réactions |

## Preuves

- Prototypes liste et canvas en React et en Vue, sur le workflow « Review demandée » : [FRONTEND_POC.md](../../selection/technologies/FRONTEND_POC.md) §4.
- Grille BF1 à BF6 : [FRONTEND_SELECTION.md](../../selection/technologies/FRONTEND_SELECTION.md) §4.

## Décision

Le builder web est une **liste d'étapes** : le trigger, puis les réactions dans l'ordre, la condition ouvrant deux colonnes ; chaque réaction a ses paramètres, une liste « Donnée à insérer » limitée aux nœuds antérieurs et des actions Monter, Descendre, Supprimer.

## Compromis et conséquences

- La condition et ses deux branches se lisent moins vite que sur un canvas.
- Tous les éditeurs ouverts imposent beaucoup d’appuis sur Tab (54 + 72 + 1 + 1 dans le parcours testé) : le builder réel doit déplacer le focus sur la réaction ajoutée et permettre de replier les réactions.
- Aucune bibliothèque de graphes à intégrer ni à rendre accessible ; une vue graphique en lecture seule reste possible plus tard (React Flow permet de traduire ses textes d'accessibilité).
- La tâche L12 ne demande plus d'alternative clavier à un canvas : la liste est elle-même utilisable au clavier.

## Résultat observé

Le builder n'est pas encore implémenté : l'utilisation au clavier et la lisibilité à 25 réactions ne sont vérifiées que sur le prototype. À compléter avec WB4 et WB7. L'intuitivité (BF6) n'a pas été mesurée ; un test avec des utilisateurs est prévu en WC14.

Le modèle de workflow retenu ensuite par le serveur ([C12](../../RNCP/C12.md), #187) a la même forme que cette liste : un trigger, une chaîne de réactions, puis une condition qui porte ses deux branches.
