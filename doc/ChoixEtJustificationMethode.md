# Choix et justification de la méthode de gestion de projet

## Objectif

Une méthode choisie et justifiée (attente du sujet : « Your selections (stack, methods, tools, features) are professionally justified »).

## Contexte réel de l'équipe

- 5 membres.
- Jalons : Plan à 1 semaine, MVP à 4 semaines, puis Final.
- Clients (web, mobile) et serveur construits en parallèle par des membres différents, avec le contrat OpenAPI comme interface.
- Livrable fortement évalué sur la preuve de progression, la révision des décisions et la défense individuelle.
- Le plan évoluera : le sujet précise qu'« un plan inchangé n'est pas meilleur qu'un plan révisé ».

## Méthodes étudiées

| Méthode | Avantages | Inconvénients | Adéquation |
| --- | --- | --- | --- |
| Cascade (Waterfall) | Planification claire, documentation exhaustive | Aucune place au changement, feedback tardif, intégration client/serveur repoussée à la fin | Non retenue : contredit l'esprit du sujet (plan révisable, MVP à S4) |
| Kanban | Flux continu, peu de cérémonies, limite du travail en cours | Pas de rythme ni d'engagement : peu adapté à des jalons datés, moins de points de synchronisation entre clients et serveur | Partielle |
| XP (Extreme Programming) | Qualité technique (TDD, intégration continue, refactoring) | Pair programming difficile à tenir à 5 en parallèle, ne gère pas le pilotage par jalons | Pratiques à emprunter, pas à adopter en bloc |
| Scrum | Cadence fixe alignée sur les jalons, revues et rétros réguliers, objectif de sprint partagé, backlog repriorisable | Cérémonies coûteuses si mal calibrées, rôles à bien répartir | Retenue |

## Méthode retenue : Scrum

### Justification

1. **Alignement sur les jalons** : Sprint 0 = Plan (semaine 1), Sprints 1 à 3 = semaines 2 à 4, MVP livré à la fin du Sprint 3. Le Final est découpé en sprints d'1 semaine selon la durée restante.
2. **Plan changeant** : la review et la rétro de chaque sprint produisent les preuves qui justifient une révision (backlog, sélection de features avant le gel du MVP). Chaque changement est documenté.
3. **Travail en parallèle client/serveur** : chaque sprint a un objectif commun et se découpe en tranches verticales (ex. « inscription de bout en bout »). Le contrat OpenAPI fait partie de la Definition of Done, ce qui évite l'intégration tardive.
4. **Répartition équitable** : le planning attribue explicitement les tâches, ce qui répond à l'exigence de ne pas concentrer l'effort sur quelques membres.
5. **Défense individuelle** : la review de sprint oblige chacun à présenter sa contribution, ce qui prépare la défense finale.

### Paramètres choisis

| Paramètre | Choix | Avantage | Inconvénient accepté |
| --- | --- | --- | --- |
| Durée des sprints | 1 semaine (Sprint 0 inclus) | Feedback rapide, 4 sprints avant le MVP | Cérémonies proportionnellement plus lourdes |
| Outil | GitHub Projects | Intégré au dépôt (issues, PR, CI), gratuit | Burndown et métriques limités |
| Rôles | Fixes : Scrum Master = *\[nom\]*, Product Owner = *\[nom\]* | Continuité et expertise sur la méthode | Ces deux membres codent un peu moins |

### Atténuation des inconvénients

- **Cérémonies légères** (timeboxées) : planning 45 min, daily 10 min (asynchrone possible par message), review + rétro 45 min.
- **Charge des rôles fixes** : le Scrum Master et le Product Owner restent développeurs et leur capacité de sprint est réduite en conséquence. Ils sont deux personnes distinctes.
- **Métriques** : le burndown se fait via les champs personnalisés (estimation) et les vues « Insights » de GitHub Projects.

## Organisation concrète

- **Backlog** : issues GitHub, labels par domaine (`server`, `web`, `mobile`, `docs`, `feature:<ID>`), estimation en points.
- **Board** : colonnes Backlog → Sprint → In progress → Review → Done.
- **Definition of Done** : code relu en PR, lint + tests + build verts, OpenAPI à jour, documentation mise à jour.
- **Cérémonies** : planning en début de sprint, daily, review en fin de sprint, rétrospective avec actions suivies dans le sprint suivant.

## Étapes

- Étudier plusieurs méthodes
- Les comparer selon la situation réelle de l'équipe
- Choisir une méthode et écrire la justification
- Compléter les noms du Scrum Master et du Product Owner
- Créer le board GitHub Projects et les vues (sprint, backlog)
