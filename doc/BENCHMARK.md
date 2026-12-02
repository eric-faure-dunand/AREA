# Benchmark : pourquoi chaque technologie a été choisie

Ce document résume, pour chaque brique du projet, **les candidats comparés, la comparaison effectuée et la raison du choix**. Il ne remplace pas les documents de sélection : il les synthétise et renvoie à leurs preuves. Les alternatives écartées le sont **pour ce projet** (équipe, sujet, délais), pas déclarées mauvaises en général.

## 1. Synthèse

| Brique | Choix | Statut | Base de la décision | Document détaillé |
|---|---|---|---|---|
| Serveur d'application | **Node.js + TypeScript + NestJS** | Retenu | PoC comparatif de 3 candidats | [BACKEND_SELECTION.md](backend/selection/BACKEND_SELECTION.md) |
| Persistance | **PostgreSQL 16** | Retenu, avec une réserve sur MongoDB | PoC sur PostgreSQL et SQLite ; MongoDB non mesuré | [PERSISTENCE_SELECTION.md](backend/selection/PERSISTENCE_SELECTION.md) |
| Client web | **React + TypeScript + Vite** | Retenu par l'équipe | Arguments documentés ; PoC W1 à W8 encore à jouer | [FRONTEND_CANDIDATES.md](frontend/selection/FRONTEND_CANDIDATES.md) |
| Client mobile (Android) | — | **À trancher** | Grille prête, PoC M1 à M8 à jouer | [FRONTEND_CANDIDATES.md](frontend/selection/FRONTEND_CANDIDATES.md#5-grille-de-critères--client-mobile) |
| Méthode de gestion de projet | **Scrum**, sprints d'une semaine | Retenue | Comparaison de 4 méthodes | [METHOD.md](management/METHOD.md) |
| Suivi des tâches | **GitHub Projects** | Retenu | Comparaison de 5 outils | [TOOLS.md](management/TOOLS.md) |
| Communication | **Discord** | Retenu | Comparaison de 4 outils | [TOOLS.md](management/TOOLS.md#communication--discord) |
| Lancement | **Docker Compose** | Imposé par le sujet | — | [BUILD_AND_LAUNCH_TASKS.md](management/tasks/BUILD_AND_LAUNCH_TASKS.md) |
| Intégration continue | **GitHub Actions** | Retenu, à mettre en place | Déjà utilisé pour les notifications et le miroir | [CI.md](quality/CI.md) |

Ce qui reste ouvert, et donc **non justifiable aujourd'hui** : le framework mobile, l'ORM et l'outil de migration (tâche ME1), et la forme du builder web (tâche WB1). Ces choix seront consignés dans des ADR.

## 2. Serveur d'application : NestJS

### Candidats

| Candidat | Pourquoi il était dans la comparaison |
|---|---|
| Node.js + TypeScript + **Fastify** | Framework HTTP léger, validation par schémas, génération OpenAPI, tests sans ouvrir de port |
| Node.js + TypeScript + **NestJS** | Framework structuré : modules et injection de dépendances, module OpenAPI |
| Python + **FastAPI** | OpenAPI et interface `/docs` générées depuis les modèles Pydantic |

Les critères viennent de [BACKEND_CANDIDATES.md](backend/selection/BACKEND_CANDIDATES.md) (#14). Le même back-end (`GET /items`, `POST /items` avec validation, stockage séparé des routes, 2 tests unitaires et 4 tests fonctionnels) a été codé dans les trois candidats ([BACKEND_POC.md](backend/selection/BACKEND_POC.md), code dans [poc/backend](../poc/backend)).

### Comparaison mesurée

| Critère | Fastify | NestJS | FastAPI |
|---|---|---|---|
| C1 API seule | Oui | Oui | Oui |
| C4 Isolation de la logique métier | Logique hors framework, **câblage écrit à la main** | Logique fournie aux routes **par le conteneur d'injection du framework** ; le service dépend de `@nestjs/common` | Logique hors framework, **câblage écrit à la main** |
| C6 Validation (corps simple) | Schéma JSON, `400`, un message | DTO + `ValidationPipe`, `400`, liste de messages | Pydantic, `422`, liste d'erreurs détaillées |
| C8 Tests | 6/6, sans ouvrir de port | 6/6 avec `node:test` (Jest ne charge pas NestJS 12 sur Node.js 22), supertest **ouvre un port** | 6/6, sans ouvrir de port, 1 avertissement |
| S5 Entrées invalides refusées | Oui | Oui | Oui |
| S7 Dépendances | Verrouillées, `npm audit` : 0 | Verrouillées, `npm audit` : 0 | Versions directes seulement, pas d'audit |

### Pourquoi NestJS

1. **C'est l'attendu final du sujet qui tranche** : la logique métier doit être isolée derrière des abstractions. NestJS est le seul candidat où le framework lui-même fournit cette séparation (modules, injection de dépendances) ; avec Fastify et FastAPI, la structure est à inventer et à faire respecter à la main.
2. **Validation déclarative** des entrées (DTO + `ValidationPipe`), avec des erreurs structurées.
3. **Dépendances verrouillées et auditées**, comme Fastify.
4. **Un seul langage, TypeScript, entre le serveur et le client web** (React) : les types issus de l'OpenAPI se partagent, ainsi que les outils de lint, de test et de CI.

### Compromis acceptés et alternatives écartées

- Compromis observés : tests sur `node:test` au lieu de Jest ; supertest ouvre un port temporaire ; le service métier importe un décorateur du framework.
- **Fastify** : écarté pour ce projet, car la structure manquante devrait être imposée par convention ; c'est la proposition d'Eric ([PropositionArchi_Eric.md](architecture/proposals/PropositionArchi_Eric.md)), qui reste la meilleure alternative si NestJS se révèle trop lourd.
- **FastAPI** : écarté pour ce projet, car il ajoute un second langage à côté du client web en TypeScript, et son audit de dépendances n'a pas été fait. C'était la proposition de Soha ([PropositionArchi_Soha.md](architecture/proposals/PropositionArchi_Soha.md)).
- Critères **non évalués** par le PoC (OpenAPI et test de conformité, worker, OIDC/OAuth, protections HTTP…) : voir [BACKEND_SELECTION.md §3.2](backend/selection/BACKEND_SELECTION.md#32-critères-non-évalués). Aucune affirmation n'est faite à leur sujet.

## 3. Persistance : PostgreSQL

### Candidats

| Candidat | Pourquoi il était dans la comparaison |
|---|---|
| **PostgreSQL 16** | Relationnel avec JSONB : comptes et identités relationnels, workflows semi-structurés |
| **SQLite** | Borne basse : aucune infrastructure |
| **MongoDB** | Référence « documents » : un workflow est naturellement un document |

Critères et poids : [PERSISTENCE_CANDIDATES.md](backend/selection/PERSISTENCE_CANDIDATES.md). Résultats : [PERSISTENCE_SELECTION.md](backend/selection/PERSISTENCE_SELECTION.md), code dans [persistence-poc/](../persistence-poc/).

### Comparaison mesurée

| Scénario | PostgreSQL | SQLite | MongoDB |
|---|---|---|---|
| Unicité : e-mail, `(fournisseur, sub)`, `(utilisateur, service)` | Réussi | Réussi | Non exécuté |
| Workflow de 6, 50 et 500 réactions relu à l'identique | Réussi | Réussi | Non exécuté |
| Déduplication, 2 processus sur 1000 événements | Réussi, vraie concurrence (500 / 500) | Réussi, peu d'entrelacement (1000 / 0) | Non exécuté |
| API + worker en écriture simultanée | 0 erreur | Sans attente de verrou : « database is locked » | Non exécuté |
| Jeton chiffré absent du dump, altération détectée | Réussi | Réussi | Non exécuté |
| Rôles à moindre privilège (API, worker) | Réussi | **Aucun rôle** dans le moteur | Non exécuté |
| Agrégation sur 10 000 runs, sauvegarde / restauration, suppression en cascade | Réussi | Réussi | Non exécuté |
| **Score pondéré sur les critères mesurés (73 points)** | **66,4 (91 %)** | **49,4 (68 %)** | Non noté |

### Pourquoi PostgreSQL

1. **Seul candidat mesuré qui couvre tout le besoin sans réserve connue** : unicité atomique sous vraie concurrence (déduplication des événements des hooks), rôles distincts pour l'API et le worker, cascade pour la suppression de compte, sauvegarde et restauration.
2. **Adapté à l'architecture** : deux processus (API et worker) écrivent en même temps, ce que SQLite gère mal.
3. **Adapté aux features retenues** : SEC-CRYPTO (jetons chiffrés), SYS-BACKUP (`pg_dump` / `pg_restore`), ENG-RETRY (runs et étapes persistés).
4. **L'avance sur SQLite est stable** : les 27 points non notés ne peuvent pas inverser le classement ([analyse de sensibilité](backend/selection/PERSISTENCE_SELECTION.md#sensibilité--ces-27-points-peuvent-ils-changer-le-résultat-)).

### Compromis acceptés et alternatives écartées

- Compromis : un conteneur de plus, des migrations, des identifiants et des rôles à provisionner.
- **SQLite** : écarté pour ce projet (un seul écrivain à la fois, aucun rôle, protection limitée aux droits du fichier), alors que l'API et le worker écrivent en parallèle et que le sujet insiste sur la sécurité.
- **MongoDB** : écarté **provisoirement**, car la majorité des données est relationnelle. **Cette conclusion n'est pas prouvée** : le PoC MongoDB doit être lancé avant la défense ([conditions de révision](backend/selection/PERSISTENCE_SELECTION.md#10-conditions-de-révision)).
- Restent aussi à vérifier : le démarrage de PostgreSQL via Docker Compose (E1) et l'absence d'exposition hors du réseau interne (S1).

## 4. Client web : React + TypeScript + Vite

### Candidats

| Candidat | Famille |
|---|---|
| **React + Vite** (TypeScript) | Bibliothèque |
| Vue 3 + Vite (TypeScript) | Framework progressif |
| Svelte (sans SvelteKit) | Compilateur |
| Angular (sans rendu serveur) | Framework complet |

Critères éliminatoires (WE1 à WE5, WS1 à WS3) et pondérés (WP1 à WP10) : [FRONTEND_CANDIDATES.md §4](frontend/selection/FRONTEND_CANDIDATES.md#4-grille-de-critères--client-web).

### Comparaison selon la grille

Les PoC web (W1 à W8) n'ont pas encore été joués : la comparaison ci-dessous s'appuie sur les hypothèses documentées dans FRONTEND_CANDIDATES.md et dans les propositions d'architecture. Elle justifie le choix de l'équipe, mais **chaque ligne reste à confirmer par le PoC correspondant**.

| Critère | React + Vite | Vue 3 + Vite | Svelte | Angular |
|---|---|---|---|---|
| WE1 Client seul, fichiers statiques | Oui (Vite, sans Next.js) | Oui | Oui (sans SvelteKit) | Oui (sans rendu serveur) |
| WE2 / WP2 Builder de nœuds | React Flow, bibliothèque de référence | Vue Flow | Svelte Flow | Bibliothèque à identifier |
| WP1 Accessibilité | Composants accessibles nombreux (par exemple React Aria) ; axe-core dans les tests | Bibliothèque accessible à choisir | Avertissements à la compilation, écosystème plus petit | Outillage intégré |
| WE3 / WP3 Deux langues | react-i18next | vue-i18n | Moins mature | i18n intégrée |
| WE5 / WP4 Client OpenAPI typé | Génération TypeScript (par exemple `openapi-fetch`) | Idem | Idem | Idem |
| WS1 Échappement par défaut | Oui (JSX) ; API à éviter : `dangerouslySetInnerHTML` | Oui ; à éviter : `v-html` | Oui ; à éviter : `{@html}` | Oui |
| WS2 CSP stricte | Build Vite sans évaluation de code | Gabarits précompilés par Vite | Compilé | À vérifier |
| WP8 Courbe d'apprentissage | Écosystème le plus documenté ; nombreux choix à assembler (routage, formulaires, i18n) | Prise en main douce | Simple mais peu de ressources | La plus longue en une semaine |
| Cohérence avec la stack | **TypeScript, comme le serveur NestJS** | TypeScript | TypeScript | TypeScript |

### Pourquoi React + TypeScript + Vite

1. **Le builder est la pièce la plus risquée du client web** : React Flow est la bibliothèque de graphes de nœuds la plus utilisée, et un panneau latéral de formulaire permet de construire toute la chaîne au clavier (critère éliminatoire de la forme du builder). Les composants accessibles de l'écosystème React réduisent le risque WCAG AA.
2. **Un seul langage avec le serveur** : TypeScript côté NestJS et côté web, avec un client généré depuis l'OpenAPI ; un changement de contrat qui casse le client est détecté à la compilation (WC3 de [WEB_CLIENT_TASKS.md](frontend/tasks/WEB_CLIENT_TASKS.md)).
3. **Vite produit des fichiers statiques** servis depuis un conteneur, sans framework full-stack (déconseillé par le sujet).
4. **Écosystème et documentation les plus larges**, utiles pour une équipe qui doit livrer un MVP en trois sprints.

### Compromis acceptés et alternatives écartées

- Compromis : React impose d'assembler soi-même routage, formulaires et internationalisation ; ces choix sont faits en WC1 et consignés dans l'ADR des clients (AD-4).
- **Vue 3** : alternative crédible (Vue Flow, vue-i18n), proposée par Soha ; écartée pour ce projet au profit d'un écosystème plus large pour le builder et l'accessibilité.
- **Svelte** : écosystème d'accessibilité, de tests et d'i18n plus réduit.
- **Angular** : courbe d'apprentissage trop longue pour le calendrier, et bibliothèque de graphes adaptée à identifier.
- À confirmer par les PoC : W1 (CSP stricte), W2 (axe-core et 2 langues), W5 (échappement), W7 et W8 (forme du builder, décidée en WB1).

## 5. Client mobile : à trancher

Aucun document ne retient encore de framework mobile. Les candidats et la grille sont prêts ([FRONTEND_CANDIDATES.md §5](frontend/selection/FRONTEND_CANDIDATES.md#5-grille-de-critères--client-mobile)) :

| Candidat | Argument principal | Point à vérifier en priorité |
|---|---|---|
| React Native (Expo) | Même langage et même modèle (React) que le web | Build APK **local** dans Docker, sans service cloud (ME1) |
| Flutter | Un seul code, APK par une commande, sémantique d'accessibilité | Taille et temps du build dans Docker ; ajoute le langage Dart |
| Kotlin + Jetpack Compose | Référence pour l'accessibilité Android | Courbe d'apprentissage, aucun partage de code avec le web |
| Capacitor | Réutilise le travail web | Accessibilité de la WebView avec TalkBack |

Avec un client web en React, **React Native est le candidat le plus cohérent avec la stack**, mais ce n'est pas une décision : la grille doit être appliquée en commençant par le PoC M1 (APK dans Docker), éliminatoire. Le plan d'audit d'accessibilité est écrit sans présumer du framework ([ACCESSIBILITY_AUDIT_TASKS.md](frontend/tasks/ACCESSIBILITY_AUDIT_TASKS.md)).

## 6. Organisation : Scrum, GitHub Projects, Discord

| Besoin | Choix | Alternatives comparées | Raison principale |
|---|---|---|---|
| Méthode | **Scrum**, sprints d'une semaine | Cascade, Kanban, XP | Cadence alignée sur les jalons (Plan, MVP à 4 semaines, Final), revues qui préparent la défense, backlog repriorisable ([METHOD.md](management/METHOD.md)) |
| Suivi des tâches | **GitHub Projects** | Jira, Trello, Notion, Linear | Relié aux issues, PR et milestones, sans compte ni outil supplémentaire ([TOOLS.md](management/TOOLS.md)) |
| Communication | **Discord** | Slack, Teams, Mattermost | Gratuit, souple, reçoit les notifications GitHub par webhook ([GITHUB_WORKFLOWS.md](quality/GITHUB_WORKFLOWS.md)) |

## 7. Autres choix techniques déjà documentés

Ces choix sont proposés dans les plans de tâches et doivent être validés en sprint planning ; ils ne découlent pas d'un benchmark propre.

| Sujet | Proposition | Raison | Où |
|---|---|---|---|
| Fournisseur OIDC | Google | Projet Google déjà nécessaire pour Gmail et Calendar | [ACCOUNT_AUTH_TASKS.md](backend/tasks/ACCOUNT_AUTH_TASKS.md#2-décisions-à-valider-en-sprint-0) |
| Hachage des mots de passe | Argon2id | Algorithme recommandé pour les mots de passe | Idem |
| Chiffrement des jetons délégués | Chiffrement authentifié (AES-GCM) côté application | Dump illisible et altération détectée, vérifiés dans le PoC de persistance | [FEATURE_TASKS.md](features/FEATURE_TASKS.md) (SEC-CRYPTO) |
| Détection des Actions | Polling avec curseur persisté et déduplication | Les webhooks exigent une URL publique ; décision finale dans l'ADR des hooks (H1) | [HOOKS_TASKS.md](backend/tasks/HOOKS_TASKS.md) |
| Audit d'accessibilité web | axe-core | Résultats reliés aux règles WCAG, exécutable en test automatisé | [ACCESSIBILITY_AUDIT_TASKS.md](frontend/tasks/ACCESSIBILITY_AUDIT_TASKS.md) |

## 8. Règles suivies

- **Aucune note sans preuve** : un résultat de PoC, une commande reproductible ou une documentation officielle. Quand une preuve manque, le document le dit (MongoDB, PoC web, choix mobile).
- **Mêmes scénarios pour tous les candidats** d'une même brique.
- **Révisable** : un choix est revu par un ADR qui remplace le précédent si une vérification change le résultat (voir les conditions de révision de chaque document de sélection).
- **Chaque membre doit pouvoir décrire le produit avec une alternative rejetée** (critère d'ENG-ADR, [FEATURE_SELECTION.md](features/FEATURE_SELECTION.md)).
