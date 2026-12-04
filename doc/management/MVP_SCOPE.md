# Périmètre attendu au MVP : questions au local manager

## 1. Objectif

Savoir quelles sub-issues marquées « si présent au MVP » sont à faire.

Le sujet ne tranche pas quatre points sur le contenu du MVP. Ce document :

1. formule les questions à poser au local manager ;
2. note ses réponses, avec la date et la personne qui les a recueillies ;
3. en déduit, pour chaque issue concernée, si elle est **à faire au MVP** ou **reportée au Final**.

**État :** questions prêtes, **réponses à recueillir**. Tant qu'une réponse manque, l'équipe applique l'hypothèse de travail de la question (section 3), et l'indique comme telle dans ses revues de sprint.

## 2. Ce que dit le sujet

Les livrables du MVP (Milestone 2) tels qu'ils sont repris dans les issues :

| Livrable du sujet | Issue | Point non tranché |
|---|---|---|
| « A reproducibly deployable product » | [#99](https://github.com/eric-faure-dunand/AREA/issues/99) | Quels clients font partie de la stack au MVP, et où le produit est déployé |
| « A workflow running end to end, containing a trigger, at least two reactions, and one condition » | [#100](https://github.com/eric-faure-dunand/AREA/issues/100) | Comment le workflow est créé (builder web ou non), quelle authentification est prête |
| « A first technical documentation of the core architecture » | [#101](https://github.com/eric-faure-dunand/AREA/issues/101) | Ce qu'elle doit contenir |
| Automatisations à chaque contribution (linter, tests, build) | [#106](https://github.com/eric-faure-dunand/AREA/issues/106) | Linter des clients seulement s'ils sont présents |

Le sujet dit seulement que le produit doit être « utilisable de bout en bout ».

## 3. Questions

Chaque question est posée telle quelle. Les options servent à obtenir une réponse précise ; l'hypothèse de travail est ce que l'équipe fait si la réponse n'est pas encore connue.

### Q1. Clients présents au MVP

> **Le client web et le client mobile doivent-ils être présents au MVP ? Si oui, avec quel périmètre minimal ?**

| Option | Conséquence |
|---|---|
| A. Aucun client : le MVP se démontre par l'API (interface OpenAPI navigable) | #112, #113, #157, #158 reportées au Final |
| B. Client web seulement | #112 et #157 à faire ; #113 et #158 reportées |
| C. Client web et client mobile | #112, #113, #157 et #158 à faire |
| D. Les deux clients, mais le mobile peut se limiter à la liste des workflows | Comme C, avec un périmètre mobile réduit (M9 et M10 de [MOBILE_CLIENT_TASKS.md](../Frontend/tasks/MOBILE_CLIENT_TASKS.md)) |

**Pourquoi on pose la question :** « utilisable de bout en bout » peut viser le parcours utilisateur complet (donc un client) ou seulement l'exécution du workflow côté serveur. Le build de l'APK prend à lui seul environ 9 minutes et 10 Go dans Docker ([FRONTEND_SELECTION.md §7](../selection/technologies/FRONTEND_SELECTION.md#7-client-mobile)) : l'inclure au MVP a un coût réel.

**Hypothèse de travail :** option **B** (client web seulement). Les plans prévoient déjà au Sprint 3 la création du workflow NASA depuis le web (WB10 de [WEB_CLIENT.md](../Frontend/tasks/WEB_CLIENT.md)) ; le mobile reste développé (M9 à M12) mais n'est pas exigé dans la stack du MVP.

**Réponse du local manager :** _à compléter_

### Q2. Création du workflow du MVP

> **Le workflow du MVP doit-il être créé avec le builder web, ou peut-il être créé autrement (appel à l'API, données de démonstration chargées au démarrage) ?**

| Option | Conséquence |
|---|---|
| A. Avec le builder web obligatoirement | Les tâches WB1 à WB8 et WB10 de [WEB_CLIENT.md](../Frontend/tasks/WEB_CLIENT.md) sont bloquantes pour le MVP |
| B. Par l'API (par exemple depuis l'interface OpenAPI) | Le builder peut être partiel au MVP ; la validation à l'enregistrement reste démontrée par l'API |
| C. Par des données chargées au démarrage | Le plus rapide, mais ne montre ni le builder ni la validation à l'enregistrement |

**Pourquoi on pose la question :** le builder est la plus grosse partie du client web (31 points au MVP dans le plan web). S'il n'est pas exigé, une partie de cette charge peut glisser au Final.

**Hypothèse de travail :** option **A** si Q1 vaut B, C ou D ; option **B** si Q1 vaut A. Dans tous les cas, l'enregistrement passe par l'API et sa validation : aucun workflow n'est inséré directement en base.

**Réponse du local manager :** _à compléter_

### Q3. Contenu de la première documentation technique

> **Que doit contenir la première documentation technique de l'architecture cœur ? Les thèmes suivants sont-ils tous attendus au MVP, ou certains peuvent-ils attendre le Final ?**

| Thème | Sub-issue de #101 | Proposition de l'équipe |
|---|---|---|
| Composants, interactions, style d'architecture | [#130](https://github.com/eric-faure-dunand/AREA/issues/130) | Au MVP |
| Décomposition en conteneurs, justifiée | [#131](https://github.com/eric-faure-dunand/AREA/issues/131) | Au MVP |
| Modèle de workflow et sémantique d'échec | [#132](https://github.com/eric-faure-dunand/AREA/issues/132) | Au MVP |
| Persistance : modèle et justification | [#133](https://github.com/eric-faure-dunand/AREA/issues/133) | Au MVP |
| Décision sur les événements des hooks | [#134](https://github.com/eric-faure-dunand/AREA/issues/134) | Au MVP |
| Identités externes et cycle de vie des credentials | [#135](https://github.com/eric-faure-dunand/AREA/issues/135) | Partiel au MVP (ce qui existe), complet au Final |
| Relecture de la documentation par rapport au code | [#136](https://github.com/eric-faure-dunand/AREA/issues/136) | Au MVP |

Questions complémentaires à poser en même temps :

- Un format est-il attendu (un document unique, plusieurs documents, des schémas) ?
- Les ADR (feature ENG-ADR) peuvent-ils servir de justification dans cette documentation ?

**Pourquoi on pose la question :** le sujet ne détaille pas son contenu au MVP ; les sub-issues de #101 reprennent les thèmes de la documentation finale.

**Hypothèse de travail :** tous les thèmes ci-dessus, chacun **limité à ce qui existe réellement au MVP**, dans `doc/architecture/ARCHITECTURE.md` et les documents de la tâche TD-2 et suivantes ([TECH_DOC.md](tasks/TECH_DOC.md)).

**Réponse du local manager :** _à compléter_

### Q4. Lieu de déploiement du MVP

> **Où le MVP doit-il être déployé : sur une machine de l'équipe avec Docker Compose, sur la machine de l'évaluateur à partir d'un clone du dépôt, ou sur un serveur accessible en ligne ?**

| Option | Conséquence |
|---|---|
| A. Machine de l'équipe, en local | Ce que prévoient les plans actuels ; démonstration en direct sur un poste de l'équipe |
| B. Machine de l'évaluateur, depuis un clone | Le README (#115) et la vérification depuis un clone neuf (#116) deviennent critiques ; les secrets de démonstration (clé NASA, application Discord) doivent pouvoir être fournis sans être commités |
| C. Serveur en ligne | Hébergement, HTTPS et nom de domaine à prévoir ; facilite les adresses de retour OAuth2 et l'accès depuis un téléphone |

**Pourquoi on pose la question :** le sujet impose Docker Compose mais ne dit pas où la stack tourne au MVP. Les fournisseurs OAuth2 n'acceptent comme adresse de retour que `https://` ou `http://localhost`, ce qui pèse sur l'option C et sur le mobile.

**Hypothèse de travail :** option **A**, en gardant la stack reproductible depuis un clone neuf (#116), ce qui couvre aussi l'option B.

**Réponse du local manager :** _à compléter_

### Q5. Authentification au MVP (question complémentaire)

> **Quelle authentification doit être prête au MVP : création et confirmation de compte, authentification locale, authentification OIDC ?**

Cette question n'est pas dans la description de #109, mais [#121](https://github.com/eric-faure-dunand/AREA/issues/121) en dépend : le workflow du MVP doit appartenir à un utilisateur authentifié, et le sujet ne dit pas quelles méthodes doivent être prêtes au MVP.

| Option | Conséquence |
|---|---|
| A. Authentification locale seulement (compte confirmé) | U1 à U8 de [ACCOUNT_AUTH_TASKS.md](../Backend/tasks/ACCOUNT_AUTH_TASKS.md) au MVP ; OIDC au Final |
| B. Locale et OIDC | Les tâches OIDC U9 à U11 deviennent bloquantes pour le MVP |

**Hypothèse de travail :** option **B**, conformément au plan actuel (OIDC au Sprint 2) ; repli sur A si OIDC prend du retard.

**Réponse du local manager :** _à compléter_

## 4. Décision par issue

À remplir une fois les réponses connues. « À faire » signifie que l'issue entre dans le périmètre du MVP ; « reportée » qu'elle passe au Final, sans être fermée.

| Issue | Titre | Dépend de | À faire si | Décision |
|---|---|---|---|---|
| [#112](https://github.com/eric-faure-dunand/AREA/issues/112) | Ajouter le client web à la stack | Q1 | Q1 = B, C ou D | _à compléter_ |
| [#113](https://github.com/eric-faure-dunand/AREA/issues/113) | Produire l'application Android via la stack | Q1 | Q1 = C ou D | _à compléter_ |
| [#157](https://github.com/eric-faure-dunand/AREA/issues/157) | Configurer le linter du client web | Q1 | Q1 = B, C ou D | _à compléter_ |
| [#158](https://github.com/eric-faure-dunand/AREA/issues/158) | Configurer le linter du client mobile | Q1 | Q1 = C ou D | _à compléter_ |
| [#101](https://github.com/eric-faure-dunand/AREA/issues/101) et #130 à #136 | Première documentation technique | Q3 | Selon la réponse, thème par thème | _à compléter_ |
| [#99](https://github.com/eric-faure-dunand/AREA/issues/99), #115, #116 | Produit déployable, README, clone neuf | Q1, Q4 | Toujours ; le périmètre dépend de Q4 | À faire (périmètre à préciser) |
| [#100](https://github.com/eric-faure-dunand/AREA/issues/100) | Workflow de bout en bout | Q2 | Toujours ; le mode de création dépend de Q2 | À faire (mode à préciser) |
| [#121](https://github.com/eric-faure-dunand/AREA/issues/121) | Authentifier l'utilisateur propriétaire du workflow | Q5 | Toujours ; les méthodes dépendent de Q5 | À faire (méthodes à préciser) |

## 5. Procédure

| Étape | Responsable proposé | Résultat attendu |
|---|---|---|
| 1. Poser les questions Q1 à Q5 au local manager, à l'oral ou par écrit | Eric (Product Owner) | Réponses obtenues avant le sprint planning du Sprint 2 |
| 2. Recopier chaque réponse dans la section 3, **au plus près des mots du local manager**, avec la date et le canal | Soha (Scrum Master) | Réponses tracées dans le dépôt, par une PR relue |
| 3. Remplir la section 4 et mettre à jour chaque issue concernée (commentaire avec le lien vers ce document ; titre ou label si l'issue est reportée) | Eric | Aucune sub-issue « si présent au MVP » sans décision |
| 4. Répercuter les décisions dans les plans ([MVP_DELIVERABLES_TASK.md](tasks/MVP_DELIVERABLES_TASK.md), [BUILD_AND_LAUNCH_TASKS.md](tasks/BUILD_AND_LAUNCH_TASKS.md), plans web et mobile) | Responsable de chaque plan | Plans cohérents avec le périmètre retenu |
| 5. Fermer #109 | Eric | Toutes les réponses notées, section 4 complète |

Si une réponse arrive après le début du Sprint 2, la décision prise entre-temps avec l'hypothèse de travail est conservée dans ce document avec sa date, et la révision est notée dans l'analyse des changements du MVP (MVP-8 du plan des livrables du MVP).

## 6. Journal des réponses

| Date | Question | Réponse (au plus près des mots du local manager) | Canal | Noté par |
|---|---|---|---|---|
| _à compléter_ | | | | |
