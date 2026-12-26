# Analyse du plan au MVP

Ce document est l'analyse du plan demandée au MVP (tâche MVP-8 de [MVP_DELIVERABLES_TASK.md](tasks/MVP_DELIVERABLES_TASK.md)). Il se remplit par étapes :

| Partie | Issue | État |
|---|---|---|
| 1. État des lieux du plan du Milestone 1 | [#137](https://github.com/eric-faure-dunand/AREA/issues/137) | **Rédigée** (section 1) |
| 2. Changements significatifs | [#138](https://github.com/eric-faure-dunand/AREA/issues/138) | **Rédigée** (section 2) |
| 3. Analyse de chaque changement | [#139](https://github.com/eric-faure-dunand/AREA/issues/139) | **Rédigée** (section 3) |
| 4. Plan restant mis à jour | [#140](https://github.com/eric-faure-dunand/AREA/issues/140) | **Rédigée** (section 4), à valider en sprint planning |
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

## 3. Analyse de chaque changement

Pour chaque changement de la section 2 : la **preuve** qui l'a causé, son **coût** et ses **conséquences**. Les changements techniques (CH-1 à CH-8) indiquent en plus les **solutions comparées** et les **contraintes** prises en compte : délais, coûts, qualité, sécurité.

Les coûts sont donnés en story points quand les plans en donnent (tâches ajoutées, déplacées ou retirées), et sinon par les faits observés et écrits dans les documents cités. Aucun coût n'est estimé ici sans source. Le coût financier est nul pour tous les choix techniques : les outils retenus sont libres et gratuits.

### 3.1 Changements techniques

### CH-1 : serveur en NestJS

| | |
|---|---|
| **Solutions comparées** | Node.js + TypeScript + **Fastify** (proposition d'Eric) ; **NestJS** ; Python + **FastAPI** (proposition de Soha). Le même petit back-end codé dans les trois ([BACKEND_POC.md](../Backend/selection/BACKEND_POC.md)) |
| **Contraintes prises en compte** | **Délais :** un seul candidat à apprendre pour deux développeurs serveur. **Qualité :** l'attendu final demande une logique métier isolée derrière des abstractions. **Sécurité :** dépendances verrouillées et auditées. **Coûts :** outils libres |
| **Preuve qui a causé le changement** | PoC #15 : NestJS est le seul candidat où le framework fournit lui-même la logique métier aux routes (modules, injection de dépendances) ; validation déclarative ; `npm audit` à 0 vulnérabilité ([BACKEND_SELECTION.md §4](../Backend/selection/BACKEND_SELECTION.md)) |
| **Coût de la décision** | Jest abandonné : il ne charge pas NestJS 12 sur Node.js 22, les tests passent par `node:test`. Supertest ouvre un port temporaire. Les services dépendent du paquet `@nestjs/common`. Les propositions d'architecture fondées sur Fastify ou FastAPI ne servent plus que de comparaison |
| **Conséquences** | Même langage (TypeScript) que les deux clients (CH-2, CH-3). Le découpage du serveur suit les modules NestJS (ARCH-1 des [standards](../quality/CODING_STANDARDS.md)). Les plans écrits « sans technologie supposée » (moteur, données entre nœuds) se précisent |

### CH-2 : client web en React + Vite

| | |
|---|---|
| **Solutions comparées** | **Vue 3**, **React**, **Svelte** (sans SvelteKit), **Angular**, prototypés avec les mêmes scénarios ([FRONTEND_POC.md](../selection/technologies/FRONTEND_POC.md)) |
| **Contraintes prises en compte** | **Qualité :** WCAG AA, deux langues, builder au clavier. **Sécurité :** CSP stricte, dépendances auditables. **Délais :** outillage qui fonctionne sans contournement. **Coûts :** outils libres |
| **Preuve qui a causé le changement** | PoC #11 : React est le seul candidat sans vulnérabilité signalée par `npm audit`, qui passe la CSP stricte sans réglage et dont l'outillage accepte TypeScript 7 ; i18next et Testing Library ont fonctionné sans configuration particulière ([FRONTEND_SELECTION.md §5](../selection/technologies/FRONTEND_SELECTION.md#5-choix-final--react--vite--typescript)) |
| **Coût de la décision** | Build le plus lourd : 91,0 kB gzip contre 55,1 kB pour Vue. Application assemblée à partir de bibliothèques séparées (i18n, client HTTP, tests). La proposition de Soha (Vue 3) est abandonnée |
| **Conséquences** | Même langage et même modèle de composants que le mobile (CH-3). L'outillage web (ESLint, Prettier, Vitest) est en place ([CODING_STANDARDS.md](../quality/CODING_STANDARDS.md)). La compétence de l'équipe sur React n'a pas été mesurée : à réévaluer si elle pose problème |

### CH-3 : client mobile en React Native (Expo)

| | |
|---|---|
| **Solutions comparées** | **Flutter** et **React Native (Expo)** prototypés ; **Kotlin Compose** et **Capacitor** non prototypés ([FRONTEND_SELECTION.md §7](../selection/technologies/FRONTEND_SELECTION.md#7-client-mobile)) |
| **Contraintes prises en compte** | **Délais :** pas le temps de prototyper les quatre candidats. **Qualité :** même application sur les deux, mêmes critères éliminatoires. **Sécurité :** stockage sécurisé du jeton et trafic en clair refusé vérifiés sur les deux. **Coûts :** build sans service cloud (EAS) |
| **Preuve qui a causé le changement** | Les deux candidats prototypés passent les mêmes critères éliminatoires avec des résultats proches ; le choix se fait sur la cohérence avec la stack (TypeScript et React partout) |
| **Coût de la décision** | F4 et F5 (5 points chacune) faites pour 2 candidats sur 4, code exploratoire non conservé. Build de l'APK plus long (8 min 46 s contre 6 min 14 s) et APK plus lourd (40 Mo contre 35 Mo). Les tâches d'audit prévues pour Flutter (A2, B2) sont à refaire avec les outils de React Native |
| **Conséquences** | Les types OpenAPI et les traductions peuvent être partagés avec le web. TalkBack, Accessibility Scanner et l'absence de jeton en clair restent à vérifier sur le client réel |

### CH-4 : accès à PostgreSQL par Drizzle

| | |
|---|---|
| **Solutions comparées** | **Drizzle ORM + drizzle-kit** ; **Prisma** (proposition d'Eric) ([ADR-001](../architecture/decisions/ADR-001-drizzle-persistence.md)) |
| **Contraintes prises en compte** | **Qualité :** les contraintes (unicité, rattachement d'une identité à un compte) doivent être imposées par la base et versionnées. **Délais :** décision nécessaire pour commencer U3. **Sécurité :** unicité de l'email et du couple fournisseur / `sub` garantie en base. **Coûts :** outils libres |
| **Preuve qui a causé le changement** | Validation d'Ana pour #121 et proposition d'Eric ; résultat observé : les 11 tests d'intégration de U3 passent sur PostgreSQL 16.16. **Aucun benchmark comparatif** des deux ORM n'a été fait |
| **Coût de la décision** | Chaque changement de schéma demande la relecture et le versionnement d'une migration SQL. Le choix n'est appuyé par aucune mesure comparative |
| **Conséquences** | La migration U3 crée `users` et `external_identities` avec leurs contraintes. Le schéma et les migrations sont regroupés sous `project/backend/db/` |

### CH-5 : builder web en liste d'étapes

| | |
|---|---|
| **Solutions comparées** | **Liste d'étapes** et **canvas** (nœuds reliés), prototypés avec le même workflow en React et en Vue, notés sur la grille BF1 à BF6 ([FRONTEND_SELECTION.md §4](../selection/technologies/FRONTEND_SELECTION.md#4-forme-du-builder)) |
| **Contraintes prises en compte** | **Qualité :** accessibilité au clavier (critère éliminatoire), lisibilité avec un nombre de réactions non borné. **Délais :** effort de mise en œuvre et de test (BF5). **Sécurité :** aucune bibliothèque de graphes à ajouter. **Coûts :** aucun |
| **Preuve qui a causé le changement** | PoC : la liste passe le critère éliminatoire sans contournement, reste lisible avec 25 réactions, et n'a posé aucun problème de mise en œuvre ; le canvas a demandé 4 corrections et devient illisible à 25 réactions (zoom à 0,22) |
| **Coût de la décision** | Le canvas n'est meilleur que sur la lecture de la condition (BF2), perdue. Plus d'appuis sur Tab dans le parcours testé (54 + 72 contre 40 à 55), à traiter dans le builder réel. WB4 (5 points) et L12 (5 points) changent de contenu |
| **Conséquences** | Plus de bibliothèque de graphes ; L12 n'a plus besoin d'une alternative au canvas. La forme imbriquée de la définition d'un workflow (CH-7) correspond directement à cette liste. L'ADR de WB1 reste à écrire |

### CH-6 : contrat écrit avant le code

| | |
|---|---|
| **Solutions comparées** | **Contrat d'abord** (besoins du web, puis description OpenAPI, d'où les clients génèrent leurs types) ; **code d'abord** (le serveur code ses routes, la description suit) |
| **Contraintes prises en compte** | **Délais :** le web et le mobile doivent avancer en parallèle du serveur, porté par deux personnes. **Qualité :** l'OpenAPI doit couvrir toutes les routes, erreurs comprises. **Sécurité :** les erreurs renvoient des codes, jamais de détails internes. **Coûts :** aucun |
| **Preuve qui a causé le changement** | Aucun endpoint n'existait le 06/12 alors que le web avait besoin de ses routes ; PR #177 (besoins du web), puis #197 (description OpenAPI) |
| **Coût de la décision** | Travail de description avant tout code serveur. Plusieurs points restent des propositions non validées : session du web et du mobile (Q1, Q3), fin de la connexion OIDC sur mobile (Q12). Sur `dev`, `openapi.yaml` dit être généré par `npm run openapi`, mais ni ce script ni `@nestjs/swagger` ne sont dans le serveur |
| **Conséquences** | Le web et le mobile peuvent travailler contre un serveur factice. Toute route qui change doit mettre à jour le contrat dans la même PR |

### CH-7 : définition d'un workflow imbriquée

| | |
|---|---|
| **Solutions comparées** | **Forme imbriquée** (`trigger`, `reactions`, `condition.onTrue` / `onFalse`) ; **graphe de nœuds** reliés par `next`, `onTrue`, `onFalse` (premier format de WEB_API_NEEDS.md, proposition de Soha, PoC de persistance) ; **champs fixes** (interdits par le sujet) ([C12.md](../RNCP/C12.md)) |
| **Contraintes prises en compte** | **Qualité :** les formes interdites par le sujet ne doivent pas pouvoir s'écrire ; aucun maximum de réactions. **Délais :** validation à l'enregistrement plus courte. **Sécurité :** moins de cas à valider, donc moins d'entrées malformées acceptées par erreur. **Coûts :** aucun |
| **Preuve qui a causé le changement** | Le graphe accepte des cycles, des fusions, un second trigger ou des nœuds inaccessibles qu'il faut détecter un à un (validation du PoC de persistance) ; la forme imbriquée les rend impossibles, vérifié par des tests de compilation et de DTO (4 régressions injectées, toutes détectées) |
| **Coût de la décision** | Le premier format de WEB_API_NEEDS.md et la validation du PoC de persistance ne sont pas réutilisés. Le builder et le moteur doivent suivre ce format |
| **Conséquences** | La validation à l'enregistrement (ME3, ME4) n'a plus à chercher de cycle ni de fusion. Le format est versionné (`version` 1) et une migration à la lecture est prévue s'il change |

### CH-8 : stack en trois conteneurs

| | |
|---|---|
| **Solutions comparées** | Le serveur sert aussi les fichiers du web ; web et serveur sur deux origines avec CORS ; APK construit sur la machine de chaque membre ; **trois conteneurs, le web relaie l'API et sert l'APK** ([C7.md](../RNCP/C7.md)) |
| **Contraintes prises en compte** | **Qualité :** construction reproductible, une seule commande. **Sécurité :** CSP stricte du web (`connect-src 'self'`), pas de CORS à ouvrir. **Délais :** aucun outil Android à installer chez chaque membre. **Coûts :** espace disque et temps de build |
| **Preuve qui a causé le changement** | PR #192 (#114) : une seule commande `docker compose up --build` construit et lance tout ; le web relaie `/api/` et `/about.json` et sert `/client.apk` |
| **Coût de la décision** | Premier lancement long à cause de l'APK (environ 6 à 10 minutes et 8 à 10 Go selon les mesures). Le web ne démarre qu'après la construction de l'APK. Ports 8080 et 8081 choisis sans décision écrite. Docker Compose réalisé par Florent au lieu d'Eric et Ana (CH-15) |
| **Conséquences** | Le contrat entre les composants se limite à HTTP (OpenAPI) et à un volume en lecture seule. PostgreSQL (#111) s'ajoutera comme service. Le test « clone neuf » ([DEPLOY_CHECK.md](DEPLOY_CHECK.md)) n'a pas pu vérifier l'APK |

### 3.2 Changements de périmètre, de features, de répartition et de calendrier

| # | Preuve qui a causé le changement | Coût de la décision | Conséquences |
|---|---|---|---|
| CH-9 | Réponse du local manager au suivi du 04/12 : les deux clients sont attendus au MVP, le mobile sur tout le parcours ([MVP_SCOPE.md](MVP_SCOPE.md) Q1) | M6 à M12 restent au MVP : 22 points pour une seule personne (Hilal). #113 et #158 deviennent obligatoires, avec le build de l'APK dans la stack | Le mobile doit suivre le rythme du serveur ; la charge de Hilal est à surveiller |
| CH-10 | Réponse du local manager (Q2) : la création du workflow par l'API est acceptée | Le MVP montre un workflow sans le builder : la démonstration est moins visuelle | Les tâches du builder (WB1 à WB10) ne bloquent plus le MVP ; ce qui n'est pas fini passe au Final |
| CH-11 | Réponse du local manager (Q3) : composants, conteneurs, relecture doc / code, avec schémas | Quatre sujets de documentation (#132 à #135) passent au Final, où ils s'ajoutent à la charge existante | La documentation du MVP se concentre sur ARCHITECTURE.md et C7.md |
| CH-12 | Réponse du local manager (Q4, Q5) : MVP sur un serveur en ligne, connexion locale et OIDC | Travail **non planifié** et sans points : hébergeur, nom de domaine, certificat HTTPS, déploiement et secrets, envoi d'e-mails. Coût d'hébergement éventuel | Des issues sans responsable sont à créer ; les adresses de retour OAuth2 et OIDC doivent viser le domaine HTTPS |
| CH-13 | Liste des endpoints du MVP (#163) : les identités liées passent au MVP ([WEB_API_NEEDS.md](../Frontend/WEB_API_NEEDS.md) §3) | U13 (2 points, Soha) avancée du Final au Sprint 3 | Le plan des comptes ([ACCOUNT_AUTH_TASKS.md](../Backend/tasks/ACCOUNT_AUTH_TASKS.md)) doit être mis à jour |
| CH-14 | Le stockage des jetons OAuth (C4, C5) n'est pas stable avant la fin du Sprint 3 ; il bloque la couche de chiffrement de SEC-CRYPTO ([MVP_FEATURES.md](../features/MVP_FEATURES.md)) | SC-3 et SC-4 (6 points) ne comptent plus au MVP ; AI-NODE (AN-1, AN-2, AN-4 : 8 points), la feature la plus risquée, porte la moitié des points engagés | 6 points engagés pour 4 requis ; plan de secours : SEC-CRYPTO si AI-NODE est en retard à la fin du Sprint 2 |
| CH-15 | Historique Git et section 1.6 : Docker Compose fait par Florent ; doublons constatés entre plans | D2 (3 points) change de responsable ; doublons : écran web des services (CX-5 et C11, 3 points chacune), ADR de persistance (T5, 2 points, et AD-3, 1 point) | La répartition par membre est à recalculer ; un seul responsable par doublon est à garder |
| CH-16 | Le sujet demande des preuves défendables ; chaque issue ajoutait ses preuves au fil de l'eau | Rédaction d'un document par compétence (C7, C11, C12, C13) en plus de la documentation du produit | Les preuves sont regroupées et relues avec le code ; elles doivent rester à jour avec lui |
| CH-17 | Section 1 : sur 41 tâches du Sprint 1, une seule faite au 06/12 ; premier code le 10/12 | 49 tâches en retard au 06/12, à absorber par les Sprints 2 et 3 en plus des 131 tâches prévues | Plan restant à revoir ([#140](https://github.com/eric-faure-dunand/AREA/issues/140)) : priorités, report au Final des tâches non critiques |
| CH-18 | `Build.yml` toujours commenté ; chaque client a ajouté sa propre CI pour ne pas attendre | La CI commune (#159 à #162) reste à faire ; les CI par client sont à intégrer ou à garder | Les PR du serveur ne sont pas encore vérifiées automatiquement ; la règle « CI obligatoire » ne peut pas encore être activée |

## 4. Plan restant

Proposition au **26/12/2026**, à valider en sprint planning. Les responsables sont ceux des plans de tâches existants : cette section ne réattribue rien. Une tâche sans responsable est marquée « à attribuer ».

### 4.1 Où en est le plan

| | Tâches | Points |
|---|---:|---:|
| Faites | 37 | 91 |
| En relecture (#336 à #339) | 9 | 22 |
| Restantes, dont celles prévues au MVP et non finies | 206 | 514 |

**Méthode :** les 254 tâches qui ont un responsable, des points et un sprint dans les plans de `doc/`, sauf les livrables du MVP et du rendu final. Une tâche est faite si son résultat est sur `dev`, ou si la section 1 la compte comme faite. Deux doublons sont retirés : CX-3 (même travail que C5) et CX-5 (même travail que C11). Le relevé vient du dépôt et des PR : chaque responsable doit confirmer ses propres tâches.

**Constats :**

1. **Le rythme observé ne permet pas de tout faire.** 113 points faits ou en relecture entre le 30/11 et le 26/12, soit environ 28 par semaine. À ce rythme, les 514 points restants demandent environ 18 semaines. La date du rendu final n'est pas connue ([#214](https://github.com/eric-faure-dunand/AREA/issues/214)) : c'est la première information à obtenir.
2. **Le workflow de bout en bout du MVP ([#100](https://github.com/eric-faure-dunand/AREA/issues/100)) n'est pas livré**, et tout le reste en dépend. Le chemin critique côté serveur (sessions, autorisations, validation, moteur, hooks) compte 84 points, dont 48 pour Ana et 34 pour Eric.
3. **L'OpenAPI et le serveur ne décrivent pas le même workflow.** `openapi.yaml` a une liste plate `nodes` avec `branch`, le code du serveur attend la forme imbriquée de [C12.md](../RNCP/C12.md). À corriger avant tout enregistrement depuis un client.

### 4.2 Sprints 4 et 5

Dimensionnés sur le rythme observé (5 à 8 points par personne). Le moteur passe en premier, comme demandé par la décision sur les features ([PR #331](https://github.com/eric-faure-dunand/AREA/pull/331)).

**Sprint 4, du 28/12 au 01/01 : enregistrer un workflow valide, avec une vraie session**

| Tâche | Issue | Responsable | Pts | Dépend de |
|---|---|---|---:|---|
| U7 : prolongation et déconnexion (commencée, branche `121-u7-session-refresh-logout`) | [#121](https://github.com/eric-faure-dunand/AREA/issues/121) | Ana | 3 | — |
| U8 : routes privées protégées, et `GET /api/me` | [#121](https://github.com/eric-faure-dunand/AREA/issues/121) | Ana | 2 | U7 |
| ME1 : frontières du moteur (ADR) | [#128](https://github.com/eric-faure-dunand/AREA/issues/128) | Eric et Ana | 2 | — |
| ME3, ME5 : validation de la structure, exposée à l'enregistrement | [#119](https://github.com/eric-faure-dunand/AREA/issues/119), [#120](https://github.com/eric-faure-dunand/AREA/issues/120) | Eric | 5 | ME1 |
| Aligner le workflow d'`openapi.yaml` sur le code du serveur | [#166](https://github.com/eric-faure-dunand/AREA/issues/166) | À attribuer (Soha ou Eric) | — | — |
| WC4, WC5 : pages protégées, charte visuelle | [#244](https://github.com/eric-faure-dunand/AREA/issues/244) | Soha | 5 | — |
| WB4 : éditer la structure d'un workflow | [#246](https://github.com/eric-faure-dunand/AREA/issues/246) | Florent | 5 | WB2 (#339) |
| CI commune : linter, tests, build du serveur | [#159](https://github.com/eric-faure-dunand/AREA/issues/159) à [#162](https://github.com/eric-faure-dunand/AREA/issues/162) | À attribuer | — | — |
| M6, L3 : inscription et traductions du mobile | [#222](https://github.com/eric-faure-dunand/AREA/issues/222), [#265](https://github.com/eric-faure-dunand/AREA/issues/265) | Hilal | 6 | — |

**Sprint 5, du 04/01 au 08/01 : exécuter ce workflow**

| Tâche | Issue | Responsable | Pts | Dépend de |
|---|---|---|---:|---|
| ME6, DF4 : interpréteur et résolution des références | [#128](https://github.com/eric-faure-dunand/AREA/issues/128) | Eric | 8 | ME3 |
| ME4, ME7, DF5 : opérateurs, exécutions enregistrées, clé absente | [#127](https://github.com/eric-faure-dunand/AREA/issues/127), [#128](https://github.com/eric-faure-dunand/AREA/issues/128) | Ana | 8 | ME3, ME6 |
| WC6, WB7 : session restaurée, données entre nœuds | [#221](https://github.com/eric-faure-dunand/AREA/issues/221), [#247](https://github.com/eric-faure-dunand/AREA/issues/247) | Florent | 7 | U8, WB4 |
| WC7, WB3 : catalogue, choix du trigger | [#229](https://github.com/eric-faure-dunand/AREA/issues/229), [#246](https://github.com/eric-faure-dunand/AREA/issues/246) | Soha | 5 | CX-2 pour le vrai catalogue |
| M7, L7 : connexion et composants accessibles du mobile | [#222](https://github.com/eric-faure-dunand/AREA/issues/222) | Hilal | 6 | U7, U8 |

### 4.3 Suite, dans l'ordre

Les dates seront posées quand celle du rendu final sera connue. Les tâches de clôture gardent les périodes relatives F-3 à F-0 de [AREA-final-deliverables-plan.md](../AREA-final-deliverables-plan.md).

| Lot | Contenu | Issues | Responsables | Dépend de |
|---|---|---|---|---|
| 1. Hook NASA et réactions Discord : fin du workflow du MVP | H1 à H7, CX-1, CX-2, DF1, DF2, C5, C6, C7, C9, C10, ME9 | [#122](https://github.com/eric-faure-dunand/AREA/issues/122) à [#129](https://github.com/eric-faure-dunand/AREA/issues/129) | Eric, Ana, Hilal (CX-2) | Sprint 5, #336 pour C5 |
| 2. Connexion OIDC | U2, U9, U10, U11, M8, U13 | [#219](https://github.com/eric-faure-dunand/AREA/issues/219), [#220](https://github.com/eric-faure-dunand/AREA/issues/220) | Eric, Ana, Hilal, Soha | U8 |
| 3. Clients complets | C11, WC8, WB5, WB6, WB8 à WB10, L12, M9 à M12 | [#229](https://github.com/eric-faure-dunand/AREA/issues/229), [#246](https://github.com/eric-faure-dunand/AREA/issues/246), [#253](https://github.com/eric-faure-dunand/AREA/issues/253) à [#255](https://github.com/eric-faure-dunand/AREA/issues/255) | Soha, Florent, Hilal | Lot 1 |
| 4. Autres services : au moins 6, dont 3 en OAuth2, et 12 Actions et REActions | C12 à C16, H8, ME10 | [#223](https://github.com/eric-faure-dunand/AREA/issues/223) à [#228](https://github.com/eric-faure-dunand/AREA/issues/228), [#241](https://github.com/eric-faure-dunand/AREA/issues/241) | Eric, Ana | Lot 1 |
| 5. Features sélectionnées | AN, AE, RT, SC-5 à SC-10, SB | [#266](https://github.com/eric-faure-dunand/AREA/issues/266) à [#269](https://github.com/eric-faure-dunand/AREA/issues/269) | Eric, Soha, Ana, Florent, Hilal | Moteur (AN, RT), C5 (SC-7) ; SYS-BACKUP peut commencer tout de suite |
| 6. Déploiement en ligne | Hébergeur, domaine, HTTPS, secrets, déploiement automatique | [#276](https://github.com/eric-faure-dunand/AREA/issues/276) à [#279](https://github.com/eric-faure-dunand/AREA/issues/279) | À attribuer | CI commune |
| 7. Accessibilité, documentation, défense | Audits, F1 à F20 | [#257](https://github.com/eric-faure-dunand/AREA/issues/257) à [#325](https://github.com/eric-faure-dunand/AREA/issues/325) | Plan du rendu final | Lots 1 à 6 |

### 4.4 Charge restante par membre

Points des tâches restantes, sans celles en relecture. Une tâche partagée est divisée entre ses responsables.

| Membre | Prévu au MVP, non fini | Final | Total |
|---|---:|---:|---:|
| Hilal | 71,5 | 49 | 120,5 |
| Ana | 71 | 46,5 | 117,5 |
| Eric | 76 | 30,5 | 106,5 |
| Soha | 50 | 53 | 103 |
| Florent | 36,5 | 30 | 66,5 |
| **Total** | **305** | **209** | **514** |

La répartition n'est pas équitable : Florent a environ 36 points de moins que la moyenne (103), alors que le chemin critique repose sur Ana et Eric.

### 4.5 À décider en sprint planning

| Décision | Pourquoi |
|---|---|
| Obtenir la date du rendu final auprès du local manager ([#214](https://github.com/eric-faure-dunand/AREA/issues/214)) | Sans elle, les lots ne peuvent pas être datés |
| Réduire le périmètre ou accepter l'écart | 514 points au rythme observé ne tiennent pas dans quelques semaines. Les seuils du sujet et les 10 points de features passent avant le reste |
| Donner à Florent une partie du travail sans responsable ou du chemin critique | Écart de charge de la section 4.4. La CI commune est la candidate la plus simple : la CI du web existe déjà |
| Attribuer la correction de l'OpenAPI et le déploiement en ligne | Aucun responsable aujourd'hui |
| Garder un seul responsable pour C5 / CX-3 et C11 / CX-5 | Même travail prévu dans deux plans |
