# Plan des tâches : livrables du MVP

## 1. Périmètre et calendrier

Ce plan décline les livrables attendus au MVP, quatre semaines après le début du projet, soit à la fin du Sprint 3 selon [METHOD.md](../METHOD.md). Il organise leur préparation et leur vérification sans remplacer les plans spécialisés :

| Sujet | Plan de référence |
|---|---|
| Périmètre attendu au MVP (questions au local manager, #109) | [MVP_SCOPE.md](../MVP_SCOPE.md) |
| Construction et lancement reproductibles | [BUILD_AND_LAUNCH_TASKS.md](BUILD_AND_LAUNCH_TASKS.md) |
| Workflow, moteur et validation | [WORKFLOW_ENGINE_TASKS.md](WORKFLOW_ENGINE_TASKS.md) |
| Données entre nœuds | [DATA_FLOW_TASKS.md](DATA_FLOW_TASKS.md) |
| Documentation technique | [TECH_DOC.md](TECH_DOC.md) |
| Documentation du README et de l'API | [README.md](../../../README.md) |
| Sélection et preuves des features | [FEATURE_SELECTION.md](../../selection/FEATURE_SELECTION.md) et [FEATURE.md](FEATURE.md) |
| Livrables de la phase finale | [AREA-final-deliverables-plan.md](../AREA-final-deliverables-plan.md) |

L'issue [#51](https://github.com/eric-faure-dunand/AREA/issues/51) dépend de #5 et #23, toutes deux fermées et intégrées dans `dev` (PR [#72](https://github.com/eric-faure-dunand/AREA/pull/72) pour les workflows, PR [#66](https://github.com/eric-faure-dunand/AREA/pull/66) pour la sélection des features). Le scénario MVP et les critères de sélection sont donc repris de ces décisions, pas redéfinis ici.

Le dépôt utilise `doc/architecture/` pour l'architecture. Le chemin `doc/archi/` encore cité dans [TECH_DOC.md](TECH_DOC.md) ne reflète pas l'arborescence actuelle ; le livrable d'architecture cœur prévu ci-dessous est placé dans `doc/architecture/ARCHITECTURE.md`.

Les responsables et estimations sont des propositions à confirmer en planning. Les périodes indiquent quand les tâches doivent être préparées ; les critères MVP sont vérifiés à la fin du Sprint 3.

## 2. Tâches

Estimations en story points (Fibonacci). Une dépendance vers un plan spécialisé signifie que son résultat doit être disponible, pas que son périmètre est reproduit ici.

| ID | Tâche | Pts | Responsable proposé | Période | Dépend de | Critère d'acceptation |
|---|---|---:|---|---|---|---|
| MVP-1 | Vérifier le périmètre et les critères du MVP ; consigner les responsables et les preuves attendues dans le plan de projet | 1 | Eric, avec Soha | Sprint 1 | #5, #23 | Le board et le plan identifient chaque livrable, son responsable, son échéance et sa preuve ; les critères de workflow et de features correspondent aux documents de référence |
| MVP-2 | Construire et lancer le produit de façon reproductible depuis un environnement propre | 3 | Hilal, Eric et Florent | Sprints 1 à 3 | D1 à D6 de [BUILD_AND_LAUNCH_TASKS.md](BUILD_AND_LAUNCH_TASKS.md) | Un membre qui n'a pas préparé l'environnement suit la procédure vérifiée et obtient les composants du produit démarrés ; les commandes, la configuration et les écarts sont consignés |
| MVP-3 | Intégrer et démontrer un workflow complet de bout en bout avec un trigger, une condition et au moins deux réactions | 5 | Ana et Eric, avec Florent pour le builder | Sprints 2 et 3 | Moteur et validation (ME1 à ME7 de [WORKFLOW_ENGINE_TASKS.md](WORKFLOW_ENGINE_TASKS.md)), données entre nœuds (DF1 à DF6 de [DATA_FLOW_TASKS.md](DATA_FLOW_TASKS.md)), MVP-2 | Le scénario satisfait les règles de [WORKFLOWS.md](../../architecture/WORKFLOWS.md) ; l'exécution réelle démontre le trigger, l'évaluation de la condition, au moins deux réactions et le résultat attendu |
| MVP-4 | Rédiger la première documentation technique de l'architecture cœur dans `doc/architecture/ARCHITECTURE.md` | 3 | Eric, avec relecture de Soha | Sprints 2 et 3 | Arbitrages d'architecture et résultat de MVP-2 ; TD-2 de [TECH_DOC.md](TECH_DOC.md) | Le document décrit l'architecture effectivement retenue, ses composants, leurs responsabilités et les flux principaux ; les choix importants renvoient à leurs décisions ou preuves et ne présentent pas une proposition comme une implémentation |
| MVP-5 | Vérifier que la description OpenAPI servie couvre les endpoints réellement nécessaires au MVP | 2 | Ana | Sprints 2 et 3 | API du serveur, MVP-2 ; RM-4 et RM-8 du [plan README](../../../README.md) | La description est accessible depuis le produit démarré ; chaque endpoint utilisé par le parcours MVP y figure avec ses paramètres et réponses utiles ; un contrôle du parcours confirme l'absence d'écart bloquant |
| MVP-6 | Décider, si nécessaire, de l'unique mise à jour autorisée de la sélection des features | 1 | Eric, avec Soha et les responsables concernés | Avant la fin du jalon 2 | #23, [FEATURE_SELECTION.md](../../selection/FEATURE_SELECTION.md) | Si la sélection change, la décision est prise dans la fenêtre prévue, motivée et répercutée dans la sélection et les tâches ; sinon, le maintien est consigné. Aucun changement ultérieur n'est planifié |
| MVP-7 | Vérifier et rassembler les preuves de progression observable sur au moins un tiers des points sélectionnés | 2 | Responsables des features, coordonné par Soha | Sprint 3 | MVP-6, [FEATURE_SELECTION.md](../../selection/FEATURE_SELECTION.md), tâches de [FEATURE.md](FEATURE.md) | Les preuves satisfont des critères observables des features et représentent au moins `ceil(D / 3)` points, où `D` est le total sélectionné après l'éventuelle mise à jour ; avec la sélection actuelle de 12 points, le seuil est 4 |
| MVP-8 | Mettre à jour le plan et rédiger l'analyse des changements importants depuis le Plan | 2 | Eric et Soha, avec contributions de tous | Sprint 3 | Historique du board, revues de sprint, MVP-6 | Le plan reflète l'état réel ; l'analyse `doc/managment/MVP_PLAN_REVIEW.md` relie chaque changement significatif à ses preuves déclenchantes et décrit son coût ou ses conséquences, y compris les décisions maintenues |
| MVP-9 | Préparer la défense individuelle des contributions au MVP | 2 | Tous, coordonné par Soha | Sprint 3 | Tâches réalisées, PR et preuves des MVP-2 à MVP-8 | Chaque membre peut expliquer sa contribution personnelle, ses décisions et ses vérifications, en les reliant à des tâches, PR, documents ou démonstrations |
| | **Total proposé** | **21** | | | | |

## 3. Dépendances et limites

- **Le plan vérifie les résultats intégrés** : les implémentations détaillées du lancement, du moteur, des key paths et de la documentation technique restent dans leurs plans spécialisés.
- **Le workflow MVP est déjà défini** dans [WORKFLOWS.md](../../architecture/WORKFLOWS.md) comme un scénario NASA avec une condition et des réactions sur ses branches. Il doit être démontré sur les composants réellement disponibles ; le plan ne présume pas que les connecteurs sont déjà implémentés.
- **Le seuil de progression dépend de la sélection retenue** : il est recalculé après l'éventuelle unique mise à jour autorisée par #23. Une activité non reliée à un critère observable ne compte pas comme preuve de progression.
- **Le journal des changements du MVP n'est pas le post-mortem final** : l'analyse MVP alimente la chronologie ultérieure prévue par F13 dans [AREA-final-deliverables-plan.md](../AREA-final-deliverables-plan.md), sans la remplacer.
- Les noms de services, commandes, URL et réponses OpenAPI sont vérifiés sur la stack retenue ; ils ne sont pas figés par ce plan.
