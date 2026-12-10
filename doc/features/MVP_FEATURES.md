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
| **ENG-ADR** | 1 | Soha | Au moins 3 ADR commités, datés, avec statut, dont celui du moteur de workflow | AD-1 à AD-5 |
| **SYS-BACKUP** | 2 | Hilal | Sauvegardes horodatées planifiées hors du conteneur de base, restauration en une commande, perte maximale énoncée | SB-1 à SB-5 |
| **AI-NODE** | 3 | Eric | Nœud IA dans un workflow, derrière une abstraction, avec l'implémentation déterministe ; clés publiées déclarées et références invalides refusées à l'enregistrement | AN-1 à AN-4 |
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

- **SYS-BACKUP et le serveur en ligne :** d'après la réponse du local manager notée pour [#109](https://github.com/eric-faure-dunand/AREA/issues/109), le MVP est déployé sur un serveur en ligne. Les sauvegardes doivent donc être stockées hors du conteneur de base **sur ce serveur**, et la restauration démontrée sur la stack en ligne ou sur une copie locale.
- **ENG-ADR :** les ADR du moteur de workflow, de la persistance et des clients (AD-2 à AD-4) servent aussi de justification des choix d'architecture dans la première documentation technique ([#101](https://github.com/eric-faure-dunand/AREA/issues/101)).
- **AI-NODE :** le nœud IA doit fonctionner avec l'implémentation déterministe, sans appel sortant, pour être démontrable sans dépendre d'un fournisseur de modèle.
- La charge des tâches engagées au Sprint 3 est à vérifier au sprint planning, avec le reste du MVP.
