# Features avancées au MVP


## 1. Règle à respecter

Le sujet demande, au MVP, un **progrès observable sur au moins un tiers des points sélectionnés**, réparti sur **plusieurs** features assez avancées pour être **observées et démontrées**, pas seulement commencées. Les dépendances entre features doivent être respectées (AI-EVAL exige AI-NODE).

La sélection n'a pas changé depuis le Plan ([FEATURE_SELECTION.md](FEATURE_SELECTION.md)) :

| Feature | Cat. | Responsable |
|---|---|---|
| AI-NODE | 3 | Eric |
| AI-EVAL | 2 | Soha |
| ENG-RETRY | 2 | Ana |
| ENG-ADR | 1 | Soha |
| SEC-CRYPTO | 2 | Florent |
| SYS-BACKUP | 2 | Hilal |
| **Total D** | **12** | |

**Seuil :** ⌈12 ÷ 3⌉ = **4 points**, avec au moins deux features. (L'issue cite l'exemple de 10 points, qui donnerait aussi 4.)

## 2. Décision

L'équipe s'engage à rendre **observables au MVP** trois features :

| Feature | Cat. | Responsable | Ce qui doit être observable au MVP | Tâches ([FEATURE.md](FEATURE.md)) |
|---|---|---|---|---|
| **ENG-ADR** | 1 | Soha | Au moins 3 ADR commités dont celui du moteur de workflow, avec contexte, alternatives et conséquences (critères c1 à c3, section 6) | AD-1 à AD-5 |
| **SYS-BACKUP** | 2 | Hilal | Restauration en une commande, démontrée après destruction de données (critères c2 et c3, section 6) | SB-1 à SB-4 |
| **AI-NODE** | 3 | Eric | Nœud IA dans un workflow avec l'implémentation déterministe, exécutions reproductibles, clés publiées déclarées et références invalides refusées à l'enregistrement (critères c1, c3 et c8, section 6) | AN-1, AN-2, AN-4 |
| **Total engagé** | **6** | | | |

**Vérification :** 6 points ≥ 4 requis, sur 3 features. La marge est de 2 points.

Le choix des critères d'acceptation précis à rendre observables, feature par feature, est fait dans [#143](https://github.com/eric-faure-dunand/AREA/issues/143) ; leur suivi dans [#144](https://github.com/eric-faure-dunand/AREA/issues/144).

**Dépendances respectées :** aucune des trois features engagées n'en exige une autre. AI-EVAL, qui exige AI-NODE, n'est pas engagée.

## 3. Features non engagées

Ces features **avancent comme prévu dans le plan**, mais ne sont **pas comptées** dans le seuil du MVP.

| Feature | Cat. | Avancement prévu au MVP | Pourquoi elle n'est pas engagée |
|---|---|---|---|
| SEC-CRYPTO | 2 | Inventaire des données sensibles et dump « avant » (SC-1), conception du chiffrement et de la clé (SC-2), premiers éléments de la note de preuve | La couche de chiffrement (SC-3) dépend du **stockage des jetons OAuth** (C4 et C5 de [SERVICE_SUBSCRIPTION_TASKS.md](../Backend/tasks/SERVICE_SUBSCRIPTION_TASKS.md)), qui ne sera pas stable avant la fin du Sprint 3 |
| ENG-RETRY | 2 | Modèle d'étapes et de reprise (RT-1), premières reprises bornées (RT-2, RT-3) | Dépend du moteur et du worker, livrés en même temps que le MVP ; les critères de démonstration (panne provoquée, rejeu) viennent au Final |
| AI-EVAL | 2 | Choix du cas d'usage et de la métrique (AE-1) | **Exige AI-NODE** : aucune mesure n'est possible avant que le nœud IA fonctionne |

## 4. Plan de secours

AI-NODE est la feature la plus risquée de la sélection et porte la moitié des points engagés. Sans elle, il ne reste que **3 points** (ENG-ADR + SYS-BACKUP), sous le seuil de 4.

| Étape | Moment | Décision |
|---|---|---|
| 1. Revue de risque d'AI-NODE (tâche X-2) | Fin du Sprint 2 | Eric indique si l'abstraction et l'implémentation déterministe seront intégrées au moteur à temps |
| 2. Si AI-NODE est en retard | Dès la revue | **SEC-CRYPTO devient engagée** à sa place : ENG-ADR + SYS-BACKUP + SEC-CRYPTO = **5 points**. Florent avance SC-3 et SC-4, en priorisant le stockage des jetons (C4, C5) avec Ana et Eric |
| 3. Si ce secours ne tient pas non plus | Dès que le retard est constaté | **Prévenir le local manager** ([#147](https://github.com/eric-faure-dunand/AREA/issues/147)) tant que la sélection peut encore changer, et réviser la sélection une seule fois au Milestone 2 ([FEATURE_SELECTION.md §7](FEATURE_SELECTION.md#7-règles-de-gestion-de-la-sélection)) |
| 4. Point de contrôle MVP (tâche X-4) | Sprint 3 | Le Scrum Master vérifie que les points observables atteignent au moins 4 ; la décision et sa raison sont notées dans l'analyse des changements du MVP |

Limite du secours : SEC-CRYPTO n'est pas engagée aujourd'hui justement parce que le stockage OAuth arrive tard. Si AI-NODE et le stockage OAuth sont en retard en même temps, le secours ne suffit pas : c'est l'étape 3 qui s'applique.

## 5. Conséquences pour le MVP

- **SYS-BACKUP et le serveur en ligne :** d'après la réponse du local manager notée pour [#109](https://github.com/eric-faure-dunand/AREA/issues/109), le MVP est déployé sur un serveur en ligne. La restauration (c2, c3) est démontrée sur la stack en ligne ou sur une copie locale. Le stockage des sauvegardes planifiées hors du conteneur de base, sur ce serveur (c1), vient au Final (section 6).
- **ENG-ADR :** les ADR du moteur de workflow, de la persistance et des clients (AD-2 à AD-4) servent aussi de justification des choix d'architecture dans la première documentation technique ([#101](https://github.com/eric-faure-dunand/AREA/issues/101)).
- **AI-NODE :** le nœud IA doit fonctionner avec l'implémentation déterministe, sans appel sortant, pour être démontrable sans dépendre d'un fournisseur de modèle.
- La charge des tâches engagées au Sprint 3 est à vérifier au sprint planning, avec le reste du MVP.

## 6. Critères visés au MVP

### ENG-ADR (Soha)

| Critère | Retenu au MVP | Comment l'observer | Tâches |
|---|---|---|---|
| c1. Au moins 3 ADR significatifs commités, dont un sur le moteur de workflow, chacun disant pourquoi il méritait un enregistrement | **Oui** | Les ADR dans `doc/architecture/decisions/`, avec leur rubrique « pourquoi cet ADR » | AD-1 à AD-4 |
| c2. Contexte, alternatives réelles, décision et conséquences acceptées | **Oui** | Les rubriques de chaque ADR | AD-1 à AD-4 |
| c3. Alternatives rejetées pour ce projet, pas déclarées universellement mauvaises | **Oui** | La formulation des alternatives dans chaque ADR, vérifiée par la revue croisée | AD-5 |
| c4. ADR datés, avec un statut ; un ADR remplacé pointe vers son remplaçant | Non, au Final | — | AD-7 |
| c5. N'importe quel membre décrit le produit sous une option rejetée choisie par l'évaluateur | Non, au Final | — | AD-6 |

### SYS-BACKUP (Hilal)

| Critère | Retenu au MVP | Comment l'observer | Tâches |
|---|---|---|---|
| c1. Sauvegardes horodatées planifiées, stockées hors du conteneur de base | Non, au Final | — | SB-2 |
| c2. Une seule commande ou un script documenté restaure une sauvegarde | **Oui** | La commande de restauration, documentée et lancée en direct | SB-3 |
| c3. L'évaluateur détruit des données et voit une restauration réussie, le produit fonctionnant sur les données précédentes | **Oui** | Scénario de démonstration : destruction, restauration, workflow de nouveau visible et actif | SB-4 |
| c4. Perte de données maximale énoncée, qui découle du planning | Non, au Final : elle dépend du planning de c1 | — | SB-5 |
| c5. Jetons tiers chiffrés dans les sauvegardes, ou protection documentée | Non, au Final : dépend de SEC-CRYPTO, non engagée | — | SB-6 |

Au MVP, la sauvegarde restaurée est produite par une commande manuelle ; la planification automatique (c1) vient au Final.

### AI-NODE (Eric)

| Critère | Retenu au MVP | Comment l'observer | Tâches |
|---|---|---|---|
| c1. Un nœud IA participe au workflow et aux key paths ordinaires | **Oui** | Un workflow avec un nœud IA dont une sortie est réutilisée par un nœud suivant (`{{ node_N.clé }}`) | AN-4 |
| c2. Abstraction avec une implémentation réelle et une déterministe, choisies par configuration | Non, au Final | — | AN-3 |
| c3. Exécutions déterministes reproductibles, sans rien envoyer hors de la machine | **Oui** | Deux exécutions avec l'implémentation déterministe donnent le même résultat ; aucun appel réseau sortant | AN-2 |
| c4. Coût borné (quota, timeout, taille), démontré avec ce que voit l'utilisateur | Non, au Final | — | AN-5 |
| c5. Travail identique servi sans second appel sortant | Non, au Final | — | AN-6 |
| c6. Dry run | Non, au Final | — | AN-7 |
| c7. Deux cas d'usage avec formes déclarées et user stories | Non, au Final | — | AN-8 |
| c8. Clés publiées déclarées par instance ; référence vers une clé non déclarée refusée à l'enregistrement | **Oui** | Enregistrer un workflow qui référence une clé non déclarée du nœud IA : refus avec une erreur qui nomme la clé | AN-1, AN-4 |

Au MVP, le nœud IA tourne avec la seule implémentation déterministe ; l'implémentation réelle et le choix par configuration (c2) viennent au Final.

### Synthèse

| Feature | Critères retenus au MVP | Critères au Final |
|---|---|---|
| ENG-ADR | c1, c2, c3 | c4, c5 |
| SYS-BACKUP | c2, c3 | c1, c4, c5 |
| AI-NODE | c1, c3, c8 | c2, c4, c5, c6, c7 |
| **Total** | **8 critères** | |

Une feature n'est comptée dans le total livré que quand **tous** ses critères sont observables ([FEATURE_SELECTION.md §7](FEATURE_SELECTION.md#7-règles-de-gestion-de-la-sélection)). Au MVP, ces 8 critères constituent le **progrès observable** sur les trois features engagées.

## 7. Difficulté constatée

Pour chaque feature, l'effort constaté est comparé à sa catégorie (1, 2 ou 3), tests et documentation compris. L'effort prévu en story points vient de [FEATURE.md](FEATURE.md).

| Feature | Cat. | Responsable | Effort prévu (points) | Avancement constaté | Effort comparé à la catégorie |
|---|---|---|---|---|---|
| ENG-ADR | 1 | Soha | 9 | 2 ADR écrits ([ADR-001](../architecture/decisions/ADR-001-drizzle-persistence.md), [ADR-002](../architecture/decisions/ADR-002-decomposition-en-conteneurs.md)) ; il en faut au moins 3, dont un sur le moteur de workflow | **Conforme** |
| AI-NODE | 3 | Eric | 26 | Commencée hors du dépôt ; rien encore dans le code | **Plus difficile que prévu** |
| SYS-BACKUP | 2 | Hilal | 18 | Commencée hors du dépôt ; rien encore dans le code | **Conforme** |
| SEC-CRYPTO | 2 | Florent | 24 | Pas commencée | Pas encore mesurable |
| ENG-RETRY | 2 | Ana | 21 | Pas commencée | Pas encore mesurable |
| AI-EVAL | 2 | Soha | 14 | Pas commencée ; exige AI-NODE | Pas encore mesurable |

### Pourquoi AI-NODE est plus difficile que prévu

| Cause | Détail |
|---|---|
| **Le moteur n'est pas prêt** | Le nœud IA doit participer à un workflow et à ses références (critères c1 et c8). Or l'enregistrement d'un workflow (#119), sa validation (#120) et le moteur d'exécution (#128) ne sont pas encore livrés : le nœud ne peut pas encore être branché ni démontré |
| **Abstraction et déterminisme** | Concevoir l'abstraction du fournisseur de modèle et une implémentation déterministe reproductible (critère c3) demande plus de temps que prévu |

### Conséquences

- **AI-NODE porte 3 des 6 points engagés au MVP.** Sans elle, il ne reste que 3 points (ENG-ADR et SYS-BACKUP), sous le seuil de 4 ([section 4](#4-plan-de-secours)).
- **La revue de risque prévue à la fin du Sprint 2 (X-2) est dépassée** : ce relevé en tient lieu.
- **Le secours prévu est fragile.** SEC-CRYPTO n'est pas commencée et dépend du stockage des jetons OAuth (C4, C5), lui aussi pas encore livré. La limite notée en section 4 s'applique : si AI-NODE et le stockage OAuth sont en retard en même temps, le secours ne suffit pas.
- **Suites :** le local manager a été prévenu le 16/12/2026 et conseille de garder la sélection ([section 8](#8-information-du-local-manager), [#147](https://github.com/eric-faure-dunand/AREA/issues/147)). L'équipe a décidé de garder la sélection ([FEATURE_SELECTION.md §8](FEATURE_SELECTION.md#8-décision--garder-la-sélection), [#148](https://github.com/eric-faure-dunand/AREA/issues/148)).
- **AI-EVAL dépend d'AI-NODE** : son retard suit celui d'AI-NODE.

## 8. Information du local manager

Le sujet demande de prévenir le local manager **au plus tôt** quand une feature s'avère beaucoup plus difficile, tant que la sélection peut encore changer, et d'en reparler dans le post-mortem ([#147](https://github.com/eric-faure-dunand/AREA/issues/147)).

### 8.1 Ce qui lui a été dit

Le **mercredi 16/12/2026**, à l'oral lors du suivi, Soha a présenté le relevé de la [section 7](#7-difficulté-constatée) :

- **AI-NODE est plus difficile que prévu** : le moteur de workflow dont elle dépend n'est pas livré ([#119](https://github.com/eric-faure-dunand/AREA/issues/119), [#120](https://github.com/eric-faure-dunand/AREA/issues/120), [#128](https://github.com/eric-faure-dunand/AREA/issues/128)), et l'abstraction du fournisseur avec une implémentation déterministe demande plus de temps que prévu ;
- AI-NODE porte **3 des 6 points** engagés au MVP : sans elle, la sélection passe sous le seuil de 4 points ;
- le secours prévu (SEC-CRYPTO) est **fragile**, car il n'est pas commencé et dépend lui aussi d'un module en retard (stockage des jetons OAuth) ;
- les autres features sont conformes ou pas encore mesurables.

### 8.2 Pourquoi maintenant

La sélection ne se révise qu'**une seule fois, au Milestone 2** ([FEATURE_SELECTION.md §7](FEATURE_SELECTION.md#7-règles-de-gestion-de-la-sélection)). Prévenir maintenant laisse le temps de décider ([#148](https://github.com/eric-faure-dunand/AREA/issues/148)) et, si besoin, de changer de feature avant ce point. La revue de risque prévue à la fin du Sprint 2 (X-2) n'a pas eu lieu : l'alerte arrive plus tard qu'elle n'aurait dû, mais avant que la sélection ne soit figée.

### 8.3 Réponse

**Garder la sélection** : continuer AI-NODE, et la redécider au Milestone 2 si le retard persiste. L'équipe a suivi cet avis : la sélection est gardée ([FEATURE_SELECTION.md §8](FEATURE_SELECTION.md#8-décision--garder-la-sélection), [#148](https://github.com/eric-faure-dunand/AREA/issues/148)).

### 8.4 Journal

| Date | Sujet | Canal | Réponse | Noté par |
|---|---|---|---|---|
| 16/12/2026 | AI-NODE plus difficile que prévu ; secours fragile | Oral, suivi | Garder la sélection ; redécider au Milestone 2 si le retard persiste | Soha |

### 8.5 À reprendre dans le post-mortem

Points à développer dans le post-mortem ([#294](https://github.com/eric-faure-dunand/AREA/issues/294)) :

| Question | Éléments |
|---|---|
| Qu'est-ce qui a rendu AI-NODE plus difficile ? | Dépendance à un moteur de workflow livré plus tard que prévu ; abstraction du fournisseur et déterminisme sous-estimés lors de l'estimation (26 points) |
| L'alerte est-elle arrivée à temps ? | Oui pour changer la sélection, mais tard : la revue de risque X-2 a été sautée, la difficulté a été mesurée au Sprint 3 |
| La réponse a-t-elle tenu ? | À compléter au Milestone 2 : AI-NODE livrée, réduite ou remplacée, et pourquoi |
| Que ferions-nous autrement ? | À compléter : par exemple ne pas sélectionner une feature dont le prérequis n'est pas encore livré, ou tenir la revue de risque à la date prévue |

### 8.6 Limites

- L'échange est **oral** : la seule trace est ce journal. Une confirmation écrite du local manager serait plus solide.
- La réponse est un **avis**, pas la décision de l'équipe : celle-ci est prise dans [#148](https://github.com/eric-faure-dunand/AREA/issues/148).

