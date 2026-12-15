# Analyse du plan au MVP

Ce document est l'analyse du plan demandée au MVP (tâche MVP-8 de [MVP_DELIVERABLES_TASK.md](tasks/MVP_DELIVERABLES_TASK.md)). Il se remplit par étapes :

| Partie | Issue | État |
|---|---|---|
| 1. État des lieux du plan du Milestone 1 | [#137](https://github.com/eric-faure-dunand/AREA/issues/137) | **Rédigée** (section 1) |
| 2. Changements significatifs | [#138](https://github.com/eric-faure-dunand/AREA/issues/138) | **Rédigée** (section 2) |
| 3. Analyse de chaque changement | [#139](https://github.com/eric-faure-dunand/AREA/issues/139) | À rédiger |
| 4. Plan restant mis à jour | [#140](https://github.com/eric-faure-dunand/AREA/issues/140) | À rédiger |
| 5. Révisions reportées dans la documentation | [#141](https://github.com/eric-faure-dunand/AREA/issues/141) | À rédiger |

## 1. État des lieux du plan du Milestone 1

### 1.1 Méthode

- **Date du relevé :** dimanche 6 décembre 2026, après le Sprint 1 et avant le Sprint 2.
- **Calendrier de référence** (celui des plans, suivi par l'équipe) : Sprint 0 (Plan) jusqu'au 30/11, Sprint 1 du 30/11 au 04/12, Sprint 2 du 07/12 au 11/12, Sprint 3 (MVP) du 14/12 au 18/12.
- **Tâches prises en compte :** toutes les tâches des plans de `doc/` prévues aux Sprints 0 à 3, soit **196 tâches**. Les tâches de la phase Final ne sont pas comptées.
- **Sources :** l'état des issues et des pull requests sur GitHub, le contenu du dépôt sur `dev`, et les réponses de l'équipe pour ce que GitHub ne montre pas (code commencé sur des branches non poussées, validations faites en sprint planning).
- **Statuts :**

| Statut | Sens |
|---|---|
| Faite | Le résultat existe dans le dépôt, ou la décision a été validée par l'équipe |
| En retard | Prévue au Sprint 0 ou 1, pas terminée au 06/12 (commencée ou non) |
| En cours | Tâche étalée sur plusieurs sprints, commencée |
| À venir | Prévue aux Sprints 2 ou 3, pas encore due |
| Modifiée | Contenu ou rôle changé par une décision prise depuis le Plan ; ce statut s'ajoute aux précédents |
| Abandonnée | Retirée du plan : **aucune** à ce jour |

### 1.2 Synthèse

| Sprint prévu | Tâches | Faites | En retard | En cours | À venir |
|---|---:|---:|---:|---:|---:|
| Sprint 0 (Plan) | 23 | 14 | 9 | 0 | 0 |
| Sprint 1 | 41 | 1 | 40 | 0 | 0 |
| Sprints 1 à 3 | 1 | 0 | 0 | 1 | 0 |
| Sprint 2 | 60 | 0 | 0 | 0 | 60 |
| Sprint 3 | 71 | 0 | 0 | 0 | 71 |
| **Total** | **196** | **15** | **49** | **1** | **131** |

**8 tâches sont modifiées** (section 1.5), **aucune n'est abandonnée**.

Constats :

1. **Le Plan (Sprint 0) est livré en partie.** Les trois documents de sélection (front-end, back-end, persistance) sont terminés, mais aucun ADR n'a été écrit (T5, F7, et les décisions de cadrage DF1, H1, ME1, D1), et trois issues du Milestone 1 sont en retard : le découpage du contrat d'API (#40) et de la vérification (#49), et la planification datée et assignée de toutes les tâches (#53).
2. **Le Sprint 1 a été absorbé par la fin du Plan.** Les sélections front-end et back-end ont été terminées le 02/12, pendant le Sprint 1. Sur ses 41 tâches, une seule est faite (squelette du README) ; seul le projet web a été initialisé, sans être poussé. Le projet mobile (M1) n'est pas commencé : il est à faire maintenant.
3. **Aucun code produit n'est encore dans le dépôt.** Le serveur, la base, le Docker Compose et la CI ne sont pas commencés.
4. **Le Milestone 2 n'a encore aucune issue fermée** (0 sur 76).
5. **Les Sprints 2 et 3 doivent absorber 131 tâches prévues, plus les 49 en retard.** C'est le point principal à traiter dans le plan restant ([#140](https://github.com/eric-faure-dunand/AREA/issues/140)).

### 1.3 Issues du Milestone 1 (Plan)

| Issues | Nombre | État |
|---|---:|---|
| Fermées | 48 | Faites |
| [#31](https://github.com/eric-faure-dunand/AREA/issues/31), [#44](https://github.com/eric-faure-dunand/AREA/issues/44), [#54](https://github.com/eric-faure-dunand/AREA/issues/54) | 3 | **Faites, mais pas fermées** sur GitHub (#31 regroupe #40, encore en retard) |
| [#40](https://github.com/eric-faure-dunand/AREA/issues/40), [#49](https://github.com/eric-faure-dunand/AREA/issues/49), [#53](https://github.com/eric-faure-dunand/AREA/issues/53) | 3 | **En retard** (détail ci-dessous) |

| Issue | Ce qui était attendu | Responsable | État |
|---|---|---|---|
| [#40](https://github.com/eric-faure-dunand/AREA/issues/40) Lister les tâches : contrat d'API et découverte des services | Tâches de la description OpenAPI servie avec une interface navigable (contrat entre clients et serveur, erreurs comprises), de l'endpoint de découverte des Services, Actions et REActions, et de son schéma documenté et versionnable | Eric | **En retard** : plan de tâches non rédigé |
| [#49](https://github.com/eric-faure-dunand/AREA/issues/49) Découpage en tâches : vérification (tests et automatisations) | Tâches de vérification : tests des comportements importants et automatisations à chaque contribution (MVP) ; tests de conformité OpenAPI, tests des chemins de succès et d'échec, déploiement automatisé, vérification de la documentation par un tiers (Final) | Eric | **En retard** : plan de tâches non rédigé |
| [#53](https://github.com/eric-faure-dunand/AREA/issues/53) Planification : dates, assignations et dépendances de toutes les tâches | Chaque tâche des découpages (#31, #43, #44, #49, #50) actionnable, datée, assignée et reliée à ses dépendances ; MVP à 4 semaines ; répartition équitable entre les 5 membres | Toute l'équipe | **En retard** ; elle ne peut pas être terminée tant que les découpages de #40 et #49 manquent |

### 1.4 Par plan

| Plan | Tâches jusqu'au MVP | Faites | En retard | En cours | À venir (S2, S3) | Dont modifiées |
|---|---:|---:|---:|---:|---:|---:|
| [Sélection de la persistance](../Backend/selection/PERSISTENCE.md) | 5 | 4 | 1 | 0 | 0 | 0 |
| [Sélection front-end](../Frontend/selection/FRONTEND.md) | 7 | 6 | 1 | 0 | 0 | 2 |
| [Comptes et authentification](../Backend/tasks/ACCOUNT_AUTH_TASKS.md) | 12 | 1 | 4 | 0 | 7 | 0 |
| [Abonnement aux services](../Backend/tasks/SERVICE_SUBSCRIPTION_TASKS.md) | 11 | 1 | 3 | 0 | 7 | 0 |
| [Connecteurs](../Backend/tasks/CONNECTOR.md) | 14 | 0 | 0 | 0 | 14 | 0 |
| [Hooks](../Backend/tasks/HOOKS_TASKS.md) | 7 | 0 | 3 | 0 | 4 | 0 |
| [Moteur de workflow](../Backend/tasks/WORKFLOW_ENGINE_TASKS.md) | 9 | 0 | 3 | 0 | 6 | 0 |
| [Données entre nœuds](../Backend/tasks/DATA_FLOW_TASKS.md) | 7 | 0 | 2 | 0 | 5 | 0 |
| [Client web](../Frontend/tasks/WEB_CLIENT.md) | 18 | 0 | 6 | 0 | 12 | 1 |
| [Client mobile](../Frontend/tasks/MOBILE_CLIENT_TASKS.md) | 12 | 0 | 5 | 0 | 7 | 0 |
| [Accessibilité et langues](../Frontend/tasks/ACCESSIBILITY_I18N_TASKS.md) | 13 | 1 | 7 | 0 | 5 | 1 |
| [Audit d'accessibilité](../Frontend/tasks/ACCESSIBILITY_AUDIT_TASK.md) | 17 | 1 | 5 | 0 | 11 | 2 |
| [Features sélectionnées](../features/FEATURE.md) | 26 | 0 | 5 | 0 | 21 | 2 |
| [Construction et lancement](tasks/BUILD_AND_LAUNCH_TASKS.md) | 6 | 0 | 2 | 0 | 4 | 0 |
| [README](tasks/README_TASKS.md) | 9 | 1 | 0 | 0 | 8 | 0 |
| [Documentation technique](tasks/TECH_DOC.md) | 14 | 0 | 1 | 0 | 13 | 0 |
| [Livrables du MVP](tasks/MVP_DELIVERABLES_TASK.md) | 9 | 0 | 1 | 1 | 7 | 0 |
| **Total** | **196** | **15** | **49** | **1** | **131** | **8** |

### 1.5 Tâches modifiées

| Plan | ID | Tâche | Modification | Décision à l'origine |
|---|---|---|---|---|
| Sélection front-end | F4, F5 | PoC mobiles M1 à M8 pour 4 candidats | Faits pour **2 candidats** seulement (Flutter, React Native) ; Kotlin et Capacitor non prototypés ; code exploratoire non conservé | [FRONTEND_SELECTION.md §7](../selection/technologies/FRONTEND_SELECTION.md#7-client-mobile) |
| Audit d'accessibilité | A2 | PoC des outils d'audit | Les outils mobiles prévus pour Flutter sont à choisir pour React Native ; la partie web est faite (axe-core dans le PoC front-end) | Choix du mobile : React Native |
| Audit d'accessibilité | B2 | Tests d'accessibilité mobiles en CI | Prévus avec les tests Flutter, à faire avec les outils de React Native | Choix du mobile : React Native |
| Client web | WB4 | Éditer la structure du workflow | Se fait dans la forme **liste d'étapes**, sans bibliothèque de graphes | Forme du builder ([FRONTEND_SELECTION.md §4](../selection/technologies/FRONTEND_SELECTION.md#4-forme-du-builder)) |
| Accessibilité et langues | L12 | Builder utilisable sans souris | L'alternative au canvas n'est plus nécessaire : la liste d'étapes passe le parcours au clavier | Forme du builder |
| Features sélectionnées | SC-3, SC-4 | Couche de chiffrement, clé hors dépôt | Restent prévues au Sprint 3, mais **ne comptent plus** dans les points du MVP ; SEC-CRYPTO devient la feature de secours | Features avancées au MVP ([#142](https://github.com/eric-faure-dunand/AREA/issues/142)) |

La décision de #142 change aussi le rôle d'AI-NODE (AN-1 à AN-4), désormais **engagée** au MVP pour 3 points ; ses tâches ne changent pas.

**Décision en attente, non comptée ici :** les réponses du local manager sur le périmètre du MVP ([#109](https://github.com/eric-faure-dunand/AREA/issues/109) : mobile complet, workflow créé par l'API, documentation réduite, serveur en ligne, authentification locale et OIDC) sont dans la PR [#176](https://github.com/eric-faure-dunand/AREA/pull/176), encore ouverte. Une fois validées, elles modifieront plusieurs tâches du builder, de la documentation technique et du lancement.

### 1.6 Tâches en retard

| Plan | ID | Tâche | Responsable | Sprint prévu | Constat |
|---|---|---|---|---|---|
| Sélection de la persistance | T5 | Consigner le choix dans un ADR (alternatives rejetées pour ce projet) | Florent | 0 | Aucun ADR dans le dépôt |
| Sélection front-end | F7 | Consigner les choix dans des ADR (web, mobile, forme du builder) | — | 0 | Aucun ADR dans le dépôt |
| Comptes et authentification | U2 | Créer le client OIDC chez Google (adresses de retour du serveur), secrets hors du dépôt | Eric | 1 | Non commencée |
| Comptes et authentification | U3 | Tables `users` (email et identifiant uniques, hash du mot de passe facultatif,… | Ana | 1 | Non commencée |
| Comptes et authentification | U4 | Inscription locale : validation des champs, hachage Argon2id, compte non confirmé | Eric | 1 | Non commencée |
| Comptes et authentification | U5 | Confirmation par email : jeton à usage unique valable 24 h, renvoi du lien, boîte de… | Ana | 1 | Non commencée |
| Abonnement aux services | C2 | Déclarer dans le catalogue de chaque service son type d'accès et les portées OAuth2… | Ana | 1 | Non commencée |
| Abonnement aux services | C3 | Créer les applications développeur chez chaque fournisseur (GitHub, Discord, Google en… | Eric | 1 | Non commencée |
| Abonnement aux services | C4 | Table des connexions : utilisateur, service, jetons, portées, expiration, statut ; une… | Ana | 1 | Non commencée |
| Hooks | H1 | Comparer les propositions de worker, les options de polling/webhooks et les stratégies… | Eric et Ana | 0 | Ni ADR ni PoC des hooks |
| Hooks | H2 | Ajouter le processus worker au lancement de l'environnement serveur ; le séparer du… | Ana | 1 | Non commencée |
| Hooks | H3 | Définir et migrer la persistance de l'état des hooks : état de planification, curseur… | Ana | 1 | Non commencée |
| Moteur de workflow | ME1 | Définir les frontières du moteur, ses interfaces avec la persistance et les… | Eric et Ana | 0 | ADR du moteur non écrit |
| Moteur de workflow | ME2 | Définir le modèle typé et versionné des nœuds `trigger`, `reaction` et `condition`,… | Ana | 1 | Non commencée |
| Moteur de workflow | ME3 | Implémenter la validation structurelle de la définition à la création et à la modification | Eric | 1 | Non commencée |
| Données entre nœuds | DF1 | Définir et documenter le contrat des valeurs entre nœuds : types pris en charge,… | Ana et Eric | 0 | Contrat non écrit |
| Données entre nœuds | DF2 | Déclarer les clés et leur type dans les contrats des nœuds et le catalogue des… | Ana, avec les responsables des connecteurs | 1 | Non commencée |
| Client web | WC1 | Initialiser le projet web : structure des dossiers, linter, formateur, framework de… | Florent | 1 | Projet initialisé, non mergé |
| Client web | WC2 | Brancher le client web sur la CI : lint, tests et build à chaque PR | Florent | 1 | Non commencée |
| Client web | WC3 | Client API généré depuis la description OpenAPI, avec gestion commune des erreurs… | Florent | 1 | Non commencée |
| Client web | WC4 | Navigation et routes : séparation des pages « non connecté » et « connecté »,… | Soha | 1 | Non commencée |
| Client web | WC5 | Charte visuelle et composants de base partagés (mise en page, boutons, champs,… | Soha | 1 | Non commencée |
| Client web | WB1 | Décider la forme du builder à partir des prototypes W7 et W8 (grille BF1 à BF6), et… | Florent | 0 | Forme décidée (liste d'étapes, FRONTEND_SELECTION.md §4) ; ADR non écrit |
| Client mobile | M1 | Initialiser le projet mobile : structure des dossiers, linter, framework de test, un… | Hilal | 1 | **Non commencée, à faire maintenant** : aucune trace du projet mobile dans le dépôt ni dans les branches (correction du 10/12) |
| Client mobile | M2 | Brancher le client mobile sur la CI : lint, tests et build à chaque PR | Hilal | 1 | Non commencée |
| Client mobile | M3 | Écran de configuration de l'adresse du serveur : saisie, validation du format,… | Hilal | 1 | Non commencée |
| Client mobile | M4 | Client API généré depuis la description OpenAPI, avec gestion commune des erreurs… | Hilal | 1 | Non commencée |
| Client mobile | M5 | Navigation : séparation des écrans « non connecté » et « connecté » | Hilal | 1 | Non commencée |
| Accessibilité et langues | L2 | Mettre en place la traduction sur le web : bibliothèque, fichiers FR et EN, sélecteur… | Florent | 1 | Non commencée |
| Accessibilité et langues | L3 | Mettre en place la traduction sur le mobile : bibliothèque, fichiers FR et EN, langue… | Hilal | 1 | Non commencée |
| Accessibilité et langues | L4 | Convention de nommage des clés de traduction commune aux deux clients, et test qui… | Hilal | 1 | Non commencée |
| Accessibilité et langues | L5 | Palette et typographie accessibles communes : contraste ≥ 4.5:1 pour le texte, ≥ 3:1… | Florent | 1 | Non commencée |
| Accessibilité et langues | L6 | Composants de base accessibles sur le web : boutons, champs avec étiquette, messages… | Florent | 1 | Non commencée |
| Accessibilité et langues | L7 | Composants de base accessibles sur le mobile : étiquettes pour le lecteur d'écran,… | Hilal | 1 | Non commencée |
| Accessibilité et langues | L8 | Codes d'erreur et de statut renvoyés par le serveur, documentés dans l'OpenAPI | Eric | 1 | Non commencée |
| Audit d'accessibilité | A2 | POC des outils : axe-core sur une page web, `meetsGuideline` / sémantique sur un écran… | Hilal | 0 | Fait pour le web (axe-core, PoC front-end) ; outils mobiles non essayés |
| Audit d'accessibilité | A3 | Rédiger le gabarit de rapport `docs/accessibility.md` (voir section 5) | Soha | 0 | Gabarit de rapport absent du dépôt |
| Audit d'accessibilité | B1 | Intégrer axe-core aux tests du client web et à la CI (une page = un test) | Florent | 1 | Non commencée |
| Audit d'accessibilité | B2 | Intégrer les tests Flutter de sémantique et de guidelines (étiquettes, taille des… | Eric | 1 | Prévue pour Flutter, à refaire pour React Native |
| Audit d'accessibilité | B3 | Ajouter le contrôle d'accessibilité à la Definition of Done et définir le seuil bloquant | Soha | 1 | Non commencée |
| Features sélectionnées | AN-1 | Contrat du nœud IA : interface d'abstraction du modèle, formes d'entrée et de sortie,… | Eric | 1 | Non commencée |
| Features sélectionnées | AD-1 | Modèle d'ADR : contexte, « pourquoi cet ADR », alternatives, décision, conséquences,… | Soha | 1 | Non commencée |
| Features sélectionnées | AD-2 | ADR du moteur de workflow | Eric | 1 | Non commencée |
| Features sélectionnées | AD-3 | ADR de la persistance | Ana | 1 | Non commencée |
| Features sélectionnées | AD-4 | ADR des clients (web, mobile, builder) | Florent | 1 | Non commencée |
| Construction et lancement | D1 | Comparer les topologies Compose possibles pour les stacks retenues, les besoins de… | Eric et Hilal, validation de l'équipe | 0 | Topologie Compose non décidée |
| Construction et lancement | D2 | Ajouter le socle Compose et ses configurations d'environnement d'exemple : réseaux,… | Eric et Ana | 1 | Non commencée |
| Documentation technique | TD-1 | Créer les squelettes des documents de archi/ et un index dans archi/, avec les règles de r | Soha | 1 | Non commencée |
| Livrables du MVP | MVP-1 | Vérifier le périmètre et les critères du MVP ; consigner les responsables et les… | Eric, avec Soha | print 1 | Périmètre clarifié avec le local manager (#109) ; PR #176 ouverte, non mergée |

## 2. Changements significatifs

Changements survenus depuis le Plan (Milestone 1), relevés au **15/12/2026** à partir de la section 1, des documents de décision et de l'historique Git. Cette section les **liste** ; leur analyse (preuve, coût, conséquences) est l'objet de la partie 3 ([#139](https://github.com/eric-faure-dunand/AREA/issues/139)).

| # | Domaine | Changement | Date | Source |
|---|---|---|---|---|
| CH-1 | Technologie | Serveur en **NestJS** (TypeScript), alors que les propositions d'architecture envisageaient FastAPI ou Fastify | 02/12 | [BACKEND_SELECTION.md](../Backend/selection/BACKEND_SELECTION.md) |
| CH-2 | Technologie | Client web en **React + Vite**, alors que la proposition de méthode prévoyait Vue 3 | 02/12 | [FRONTEND_SELECTION.md](../selection/technologies/FRONTEND_SELECTION.md) §5 |
| CH-3 | Technologie | Client mobile en **React Native (Expo)**, alors que la proposition de méthode prévoyait Flutter ; deux candidats prototypés sur quatre | 04/12 | [FRONTEND_SELECTION.md](../selection/technologies/FRONTEND_SELECTION.md) §7 |
| CH-4 | Technologie | Accès à PostgreSQL par **Drizzle**, et non Prisma | 15/12 | [ADR-001](../architecture/decisions/ADR-001-drizzle-persistence.md) |
| CH-5 | Architecture | Builder web en **liste d'étapes** au lieu d'un canvas : WB4 et L12 modifiées | 02/12 | [FRONTEND_SELECTION.md](../selection/technologies/FRONTEND_SELECTION.md) §4, [C11.md](../RNCP/C11.md) |
| CH-6 | Architecture | Contrat écrit avant le code : besoins du web, puis description OpenAPI du serveur, d'où le web génère ses types | 06/12 – 15/12 | [WEB_API_NEEDS.md](../Frontend/WEB_API_NEEDS.md), PR #177, #197 |
| CH-7 | Architecture | Définition d'un workflow **imbriquée** (`trigger`, `reactions`, `condition.onTrue` / `onFalse`) à la place du graphe de nœuds reliés par `next` | 14/12 | [C12.md](../RNCP/C12.md), PR #187 |
| CH-8 | Architecture | Stack en trois conteneurs (`server`, `client_web`, `client_mobile`) ; le web relaie l'API et sert l'APK | 14/12 | [C7.md](../RNCP/C7.md), PR #192 |
| CH-9 | Périmètre | Les **deux clients** sont attendus au MVP ; le mobile couvre tout le parcours, l'APK est produit par la stack | 04/12 | [MVP_SCOPE.md](MVP_SCOPE.md) Q1 |
| CH-10 | Périmètre | Le workflow du MVP peut être **créé par l'API** : le builder web ne bloque plus le MVP | 04/12 | [MVP_SCOPE.md](MVP_SCOPE.md) Q2 |
| CH-11 | Périmètre | Première documentation technique **réduite** aux composants, aux conteneurs et à la relecture doc / code ; #132 à #135 reportées au Final | 04/12 | [MVP_SCOPE.md](MVP_SCOPE.md) Q3 |
| CH-12 | Périmètre | Déploiement du MVP sur un **serveur en ligne** en HTTPS, non prévu au Plan : hébergeur, domaine, certificat et envoi d'e-mails à prévoir | 04/12 | [MVP_SCOPE.md](MVP_SCOPE.md) Q4, Q5 |
| CH-13 | Périmètre | Liaison et retrait d'un fournisseur au compte web (U13) avancés du Final au MVP | 15/12 | [WEB_API_NEEDS.md](../Frontend/WEB_API_NEEDS.md) §3 |
| CH-14 | Features | Features engagées au MVP : **ENG-ADR, SYS-BACKUP, AI-NODE** (6 points). SEC-CRYPTO, prévue au Plan pour 2 points observables, devient la feature de secours | 06/12 | [MVP_FEATURES.md](../features/MVP_FEATURES.md) |
| CH-15 | Répartition | Docker Compose (#114) pris par Florent, alors que le plan le donnait à Eric et Ana (D2) ; points sans responsable apparus avec CH-12 ; attributions en double : écran web des services (CX-5 et C11), ADR de persistance (T5 et AD-3) | 13/12 – 15/12 | Section 1.6, [BUILD_AND_LAUNCH_TASKS.md](tasks/BUILD_AND_LAUNCH_TASKS.md) |
| CH-16 | Organisation | Preuves rassemblées par compétence RNCP dans `doc/RNCP/`, à côté des ADR | 14/12 | [doc/RNCP/](../RNCP/) |
| CH-17 | Dates | Le Sprint 1 a été absorbé par la fin du Plan ; premier code produit le 10/12 (serveur #181, mobile #182), client web le 13/12, Compose le 14/12 | 10/12 – 14/12 | Section 1.2, historique Git |
| CH-18 | Dates | CI commune toujours désactivée (`Build.yml` commenté) ; chaque client a sa propre CI (`web.yml`, PR #198 pour le mobile) en attendant #159 à #162 | 13/12 – 15/12 | [CI.md](../quality/CI.md) |
