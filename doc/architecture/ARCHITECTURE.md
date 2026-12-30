# Architecture du MVP

Ce document décrit les composants du MVP, la façon dont ils communiquent, et le style d'architecture retenu, avec les raisons de ce choix. Il décrit l'architecture **visée au MVP** et indique, pour chaque élément, ce qui **existe déjà** sur `dev` et ce qui **reste à livrer**.

Les choix de technologie (NestJS, PostgreSQL, React, React Native) sont justifiés dans [BENCHMARK.md](../BENCHMARK.md) ; la décomposition en conteneurs dans [RNCP/C7.md](../RNCP/C7.md#preuve-1--décomposition-en-conteneurs).

## 1. Vue d'ensemble

```mermaid
flowchart LR
  subgraph Utilisateur
    B["Navigateur"]
    P["Téléphone Android<br/>(application installée)"]
  end

  subgraph Stack["Stack Docker Compose"]
    W["client_web<br/>nginx : build React"]
    S["server<br/>NestJS (monolithe modulaire)<br/>API + hooks"]
    G["migrate<br/>migrations Drizzle"]
    D[("db<br/>PostgreSQL 16")]
    M["client_mobile<br/>build de l'APK"]
    V[/"volume apk"/]
    DV[/"volume db_data"/]
  end

  T["Services tiers<br/>NASA, Discord, Google,<br/>GitHub, Instagram, Open-Meteo"]

  B -- "HTTP, même origine" --> W
  W -- "relaie /api/ et /about.json" --> S
  P -- "HTTP(S), adresse configurable" --> S
  S -- "SQL, réseau interne,<br/>rôle area_server" --> D
  G -- "SQL au démarrage,<br/>superutilisateur" --> D
  D --- DV
  S -- "HTTPS : hooks et REActions" --> T
  M -- "dépose client.apk" --> V
  V -- "lecture seule" --> W
  B -. "télécharge /client.apk" .-> W
```

## 2. Composants

| Composant | Technologie | Rôle | État sur `dev` |
|---|---|---|---|
| **Serveur** (`server`) | Node.js 22, TypeScript, NestJS | **Toute la logique métier** : comptes et session, connexion aux services (OAuth2), catalogue des services, enregistrement et validation des workflows, moteur d'exécution, hooks. Expose l'API HTTP décrite en [OpenAPI](../../project/backend/openapi.yaml) | Au 30/12/2026 : comptes locaux et sessions, connexions aux services avec jetons chiffrés, enregistrement des workflows codés ; validation des workflows, moteur, hooks et connecteurs à livrer (section 6) |
| **Persistance** (`db`) | PostgreSQL 16, image officielle ([PERSISTANCE_SELECTION.md](../Backend/selection/PERSISTANCE_SELECTION.md), [project/database](../../project/database/README.md)) | Comptes, identités, connexions aux services (jetons chiffrés), workflows (définition en JSONB), événements vus, runs et étapes. Données sur le volume `db_data` | Conteneur en place, sans port publié ([#111](https://github.com/eric-faure-dunand/AREA/issues/111)) ; tables des comptes, identités, jetons de confirmation, sessions, connexions aux services et workflows migrées ([db/migrations](../../project/backend/db/migrations/)) ; événements vus, runs et étapes à livrer |
| **Migrations** (`migrate`) | Drizzle Kit ([ADR-001](decisions/ADR-001-drizzle-persistence.md)), étape `migrate` du [Dockerfile du serveur](../../project/backend/Dockerfile) | Applique les migrations de [db/migrations](../../project/backend/db/migrations/) avec le superutilisateur, puis s'arrête : le serveur démarre ensuite | En place ([#111](https://github.com/eric-faure-dunand/AREA/issues/111)) |
| **Client web** (`client_web`) | React, Vite, TypeScript, servi par nginx | Parcours complet : compte, services, builder de workflows, liste et activation ; sert aussi l'APK en téléchargement | Conteneur en place ; écrans de compte en cours |
| **Client mobile** (`client_mobile`) | React Native (Expo), TypeScript | Application Android : compte, liste des workflows, activation, historique. Le service Compose **construit l'APK**, le dépose dans le volume `apk` puis s'arrête | Build de l'APK et premiers écrans en place |
| **Services tiers** | API externes | Sources des Actions et cibles des REActions | Hors de la stack |

Les deux clients ne contiennent **aucune logique métier** : ils affichent, saisissent et appellent l'API ([CODING_STANDARDS.md](../quality/CODING_STANDARDS.md), ARCH-20 à ARCH-24).

## 3. Communication entre les composants

| De → vers | Moyen | Contrat |
|---|---|---|
| Navigateur → client web | HTTP sur le port 8081 de l'hôte | Pages du build React |
| Client web → serveur | nginx relaie `/api/` et `/about.json` vers `server:3000` : une seule origine pour le navigateur, pas de CORS, CSP stricte | [OpenAPI](../../project/backend/openapi.yaml) |
| Application mobile → serveur | HTTP(S) direct, à l'adresse que l'utilisateur configure dans l'application | Même OpenAPI |
| Serveur → PostgreSQL | SQL (Drizzle, pilote `pg`) sur le réseau interne `database` de Compose, à l'adresse de `DATABASE_URL`. Rôle `area_server` : lecture et écriture des lignes, aucun droit sur le schéma. La base ne publie aucun port | Schéma Drizzle du serveur ([db/schema.ts](../../project/backend/db/schema.ts)) |
| `migrate` → PostgreSQL | SQL sur le même réseau, avec le superutilisateur, une fois par démarrage de la stack | Migrations versionnées ([db/migrations](../../project/backend/db/migrations/)) |
| Serveur → services tiers | HTTPS ; jetons OAuth2 déchiffrés au moment de l'appel, clé NASA en variable d'environnement | API de chaque fournisseur, derrière l'interface commune des connecteurs (ARCH-6) |
| `client_mobile` → `client_web` | Volume Docker `apk` (lecture seule côté web) | Fichier `client.apk` |

Les clients découvrent les services, Actions et REActions disponibles par **`GET /about.json`** : rien n'est codé en dur dans les clients.

Le réseau `database` est interne : ni l'hôte, ni Internet, ni `client_web` n'y ont accès. Seuls `server`, `migrate` et `db` y sont reliés.

### Démarrage et arrêt de la persistance

| Phase | Ordre | Garantie |
|---|---|---|
| Démarrage | `db` devient `healthy` (PostgreSQL accepte les connexions TCP), puis `migrate` applique les migrations et s'arrête avec le code 0, puis `server` démarre | Le serveur ne démarre que sur une base prête et à jour |
| Arrêt | Ordre inverse : `server` d'abord (NestJS termine les requêtes en cours, puis ferme le pool de connexions), puis `db` (arrêt « fast » de PostgreSQL : point de contrôle écrit) | Codes de sortie 0, aucune connexion coupée par la base, aucune récupération au démarrage suivant |

Ces garanties sont vérifiées par [test/testStack.sh](../../test/testStack.sh).

### Persistance des connexions déléguées

C4 introduit `service_connections` dans le schéma Drizzle retenu par
l’[ADR-001](decisions/ADR-001-drizzle-persistence.md). Une connexion
représente l’autorisation active ou à renouveler entre un compte AREA et
un service du catalogue. Plusieurs connexions au même service laisseraient
aux workflows et aux clients le choix du compte à utiliser. Le besoin du
projet est qu’une reconnexion remplace l’autorisation précédente pour
le même couple. Gmail et Calendar partagent ainsi une connexion Google,
séparée de l’identité OIDC du compte AREA.

Les colonnes textuelles dédiées distinguent jeton d’accès, rafraîchissement
et URL du webhook. Elles bornent les champs que la persistance reçoit et
permettent de vider chacun explicitement lors d’une reconnexion. Un JSON
générique serait plus flexible, mais reporterait la vérification des champs
et de leur présence sur chaque consommateur. Les chaînes chiffrées restent
opaques pour la base. Leur format est décrit dans
[ADR-006](decisions/ADR-006-chiffrement-des-jetons.md) : la persistance
chiffre à l’écriture et déchiffre à la lecture (C8).

Seuls `connected` et `reconnect_required` ont un sens pour une ligne
persistée. Pour C7, `not_connected` décrit l’absence de ligne pour un
service qui requiert une connexion et `not_required` vient du catalogue.
NASA et Open-Meteo n’ont donc ni ligne par utilisateur ni credential
délégué dans cette table.

L’écriture utilise un seul `INSERT … ON CONFLICT … DO UPDATE` sur la
contrainte d’unicité. Une séquence « lire puis insérer ou mettre à jour »
devrait gérer la course entre la lecture et l’écriture. Une séquence
« supprimer puis insérer » demanderait une transaction explicite pour
éviter un état intermédiaire et recréerait l’identité de la ligne. Avec
l’écriture retenue, PostgreSQL sérialise les écritures concurrentes sur
le même couple. La ligne finale contient un jeu cohérent issu d’une
écriture. L’ordre de ces écritures ne garantit pas la fraîcheur de
l’autorisation fournie par le service tiers.

| Tâche        | Responsabilité                                                                                               |
| ------------ | ------------------------------------------------------------------------------------------------------------ |
| C4 — Ana     | Schéma, migration et remplacement complet des credentials et des métadonnées.                                |
| C5 — Eric    | Flux OAuth2, validation du retour fournisseur, échange du code et appel de la persistance.                   |
| C7 — Ana     | Endpoints de liste, de connexion et de déconnexion, avec projection publique sans credentials.               |
| C8 — Florent | Intégration de SEC-CRYPTO au stockage, chiffrement et refus des données altérées.                            |

C4 ne réalise ni la validation des autorisations OAuth2,
ni la révocation chez le fournisseur. La cascade PostgreSQL supprime
uniquement la ligne locale. Le [README du serveur](../../project/backend/README.md#persistance-des-connexions-aux-services)
décrit le schéma, l’interface et les résultats des tests. Les responsabilités
et le cycle de vie complet figurent dans le [plan des connexions aux services](../Backend/tasks/SERVICE_SUBSCRIPTION_TASKS.md).

### Exécution du workflow du MVP

Le workflow « Photo de l'espace du jour » ([WORKFLOWS.md §6.1](../product/WORKFLOWS.md)) s'exécute **sans client ouvert** :

```mermaid
sequenceDiagram
  participant H as Hooks (dans le serveur)
  participant N as API NASA
  participant DB as PostgreSQL
  participant E as Moteur de workflow
  participant DC as Discord

  H->>N: Vérification périodique de l'APOD
  N-->>H: APOD du jour (date, media_type, url…)
  H->>DB: Enregistrer l'occurrence (date) si elle est nouvelle
  alt Occurrence déjà vue
    DB-->>H: Refus (unicité) : aucun run
  else Nouvelle occurrence
    H->>E: Lancer un run
    E->>E: Condition media_type equals "image"
    E->>DC: REAction de la branche choisie (message)
    E->>DB: Statut du run et de chaque étape
  end
```

## 4. Style d'architecture : monolithe modulaire

### 4.1 Décision

Le serveur est un **monolithe modulaire** : un seul processus NestJS, découpé en **un module par domaine** (`auth`, `users`, `serviceConnections`, `connectors`, `workflows`, `runs`, `hooks`, règle ARCH-1). La logique métier est dans les services des modules ; les modules ne se parlent que par les providers qu'ils exportent (ARCH-5).

**Les hooks tournent dans ce même processus**, par un planificateur interne au module `hooks`. Il n'y a pas de processus worker séparé au MVP (section 5).

Autour du serveur, les clients sont des composants séparés, déployés dans leurs propres conteneurs, qui ne communiquent avec lui que par l'API HTTP.

### 4.2 Comment ce style répond au sujet

| Exigence du sujet | Réponse de l'architecture |
|---|---|
| Toute la logique métier et les règles sont sur le serveur | Un seul serveur porte comptes, services, workflows, moteur et hooks ; les clients n'en contiennent pas |
| Logique métier isolée derrière des abstractions (attendu final) | Modules NestJS et injection de dépendances ; connecteurs derrière une interface commune ; modèle de workflow indépendant du framework |
| Les hooks détectent les Actions et lancent les workflows **sans client ouvert** | Les hooks tournent côté serveur, indépendamment des clients |
| Ne pas traiter indéfiniment la même occurrence | Occurrences enregistrées dans PostgreSQL avec une contrainte d'unicité ; l'état survit à un redémarrage |
| API décrite en OpenAPI, servie avec une interface navigable | Description du contrat dans [openapi.yaml](../../project/backend/openapi.yaml) ; interface navigable à servir par le serveur ([#165](https://github.com/eric-faure-dunand/AREA/issues/165)) |
| Catalogue des services lisible par machine | `GET /about.json`, généré depuis les connecteurs enregistrés |
| Clients séparés, frameworks full-stack déconseillés | Web et mobile sont des clients purs ; le web est servi par nginx, pas par le serveur |
| Construction et lancement par Docker Compose, APK installable | Un conteneur par composant, une seule commande ([README](../../README.md#lancer-le-produit)) |

### 4.3 Alternatives écartées pour ce projet

| Alternative | Pourquoi elle n'est pas retenue **pour le MVP de ce projet** |
|---|---|
| **Micro-services** (un service par domaine) | Deux personnes portent le serveur : plusieurs services, réseaux, bases et contrats internes multiplieraient le travail d'intégration et d'exploitation sans besoin de passage à l'échelle. Les transactions entre domaines (par exemple supprimer un compte et ses jetons) deviendraient distribuées |
| **Monolithe + worker séparé** pour les hooks | C'est ce que prévoyaient les plans (section 5). Il isole mieux les hooks, mais ajoute un processus, un second rôle de base et une coordination au démarrage. Écarté au MVP pour réduire la charge ; reste possible ensuite sans changer le code métier |
| **Framework full-stack** (serveur qui rend aussi les pages) | Déconseillé par le sujet ; lie le cycle de vie du web à celui du serveur |

### 4.4 Compromis acceptés

- **Un seul processus pour l'API et les hooks** : un hook lent ou en erreur peut ralentir l'API. Les appels aux services tiers sont asynchrones, bornés par des délais, et une erreur d'un hook est isolée des autres (H4 de [HOOKS_TASKS.md](../Backend/tasks/HOOKS_TASKS.md)).
- **Redémarrer le serveur arrête aussi les hooks** : l'état des hooks (occurrences vues, curseurs) est en base, donc la reprise après redémarrage ne crée pas de doublon.
- **Passage à l'échelle limité** : un seul serveur. Suffisant pour le MVP ; un worker séparé ou plusieurs instances restent possibles plus tard.

## 5. Décision : pas de worker séparé au MVP

Plusieurs documents prévoyaient un **processus worker séparé** pour les hooks. Au MVP, l'équipe retient un **monolithe modulaire seul** : le module `hooks` tourne dans le processus du serveur.

| Document | Ce qui y est écrit | Mise à jour (faite le 30/12/2026) |
|---|---|---|
| [HOOKS_TASKS.md](../Backend/tasks/HOOKS_TASKS.md) (H2) | Ajouter un processus worker séparé du cycle de vie de l'API | H2 devient : planificateur des hooks dans le serveur, démarré et arrêté avec lui |
| [CODING_STANDARDS.md](../quality/CODING_STANDARDS.md) (ARCH-7) | Le worker réutilise les modules du serveur | ARCH-7 devient : le module `hooks` utilise les autres modules par leurs exports |
| [PERSISTANCE_SELECTION.md](../Backend/selection/PERSISTANCE_SELECTION.md) | Rôles PostgreSQL distincts pour l'API et le worker | Un seul rôle applicatif au MVP, `area_server` ([project/database](../../project/database/README.md#rôles)) ; le moindre privilège entre API et hooks n'est plus séparé par rôle |
| [BACKEND_CANDIDATES.md](../Backend/selection/BACKEND_CANDIDATES.md) (C5) | Critère « worker de hooks » comme processus séparé | Note : choix du MVP différent, critère conservé pour un découpage ultérieur |

Cette décision est consignée dans l'[ADR-008](decisions/ADR-008-workflow-engine.md) (AD-2 et ME1, statut « proposée, à valider avec Eric »), avec sa condition de révision : si les hooks gênent les temps de réponse de l'API, le module `hooks` passe dans un processus séparé qui réutilise les mêmes modules. Dans les quatre documents ci-dessus, l'ancien texte est gardé et suivi d'une note « Révisé le 30/12/2026 » ([#141](https://github.com/eric-faure-dunand/AREA/issues/141)).

## 6. État au regard du MVP

| Élément | État sur `dev` | Issue |
|---|---|---|
| Serveur conteneurisé, `/health` | Fait | #110 |
| Client web conteneurisé, relais de l'API, téléchargement de l'APK | Fait | #112 |
| APK produit par la stack | Fait | #113 |
| Fichier Docker Compose | Fait | #114 |
| Description OpenAPI | Fichier commité ; le code qui le génère (`npm run openapi`) n'est pas encore sur `dev` | #164 |
| Modèle de workflow | Fait | #118 |
| PostgreSQL dans la stack | Fait : services `db` et `migrate`, réseau interne, volume `db_data` | #111 |
| Comptes locaux : inscription, confirmation par e-mail, connexion, sessions, déconnexion, `GET /api/me`, routes protégées | Fait | [#121](https://github.com/eric-faure-dunand/AREA/issues/121) (U4 à U8) |
| Connexion OIDC | À livrer | [#219](https://github.com/eric-faure-dunand/AREA/issues/219), [#220](https://github.com/eric-faure-dunand/AREA/issues/220) |
| Connexions aux services : table, jetons chiffrés, rotation de clé, `GET /api/services` | Fait | [#122](https://github.com/eric-faure-dunand/AREA/issues/122) (C4, C7, C8), [#144](https://github.com/eric-faure-dunand/AREA/issues/144) (SC-5) |
| Flux OAuth2 vers les services | À livrer | [#122](https://github.com/eric-faure-dunand/AREA/issues/122) (C5) |
| Enregistrement et relecture d'un workflow (`POST` et `GET /api/workflows`) | Fait | [#119](https://github.com/eric-faure-dunand/AREA/issues/119) |
| Validation à l'enregistrement | À livrer | [#120](https://github.com/eric-faure-dunand/AREA/issues/120) |
| Moteur d'exécution | Frontières proposées ([ADR-008](decisions/ADR-008-workflow-engine.md)) ; interpréteur à livrer | [#128](https://github.com/eric-faure-dunand/AREA/issues/128) |
| Hooks, connecteurs, runs et étapes | À livrer | [#123](https://github.com/eric-faure-dunand/AREA/issues/123) à [#127](https://github.com/eric-faure-dunand/AREA/issues/127) |
| CI commune : linter, tests, build | Fait | [#159](https://github.com/eric-faure-dunand/AREA/issues/159) à [#161](https://github.com/eric-faure-dunand/AREA/issues/161) ([PR #345](https://github.com/eric-faure-dunand/AREA/pull/345)) |
| Déploiement sur un serveur en ligne (HTTPS) | À livrer | Réponse du local manager à [#109](https://github.com/eric-faure-dunand/AREA/issues/109) ([MVP_SCOPE.md](../management/MVP_SCOPE.md)) |

## 7. Déploiement cible du MVP

La cible retenue est un **VPS Linux** exécutant la stack **Docker Compose** de
l’[ADR-002](decisions/ADR-002-decomposition-en-conteneurs.md). Un proxy HTTPS
termine TLS avec des certificats **Let’s Encrypt**. Il expose le client web et
l’accès à l’API via le routage existant. Les ports applicatifs directs et
PostgreSQL restent privés dans la cible. Le serveur contacte **Brevo** en SMTP
authentifié et chiffré. Le profil de développement local utilise **Mailpit**.
[ADR-003](decisions/ADR-003-smtp-transactionnel.md)

Le VPS permet de reprendre les images, les réseaux et les volumes Compose sur
un hôte unique. Il laisse à l’équipe les mises à jour Linux, les sauvegardes et
la reprise après panne de l’hôte. Une plateforme de conteneurs managée, comme
Cloud Run, réduit l’exploitation des serveurs mais demanderait d’adapter la
persistance et le déploiement des différents services. Kubernetes apporte
l’orchestration en cluster, avec un coût de configuration disproportionné
pour ce MVP sur un seul hôte.
[Docker Compose en production](https://docs.docker.com/compose/how-tos/production/)
· [Cloud Run](https://docs.cloud.google.com/run/docs/overview/what-is-cloud-run)
· [Kubernetes](https://kubernetes.io/docs/concepts/overview/)

Let’s Encrypt fournit des certificats publics gratuits et un renouvellement
automatisable via ACME. Un certificat autosigné demanderait de distribuer une
racine de confiance aux appareils de test. La terminaison TLS d’une plateforme
managée réduirait l’administration des certificats, avec une dépendance à
cette plateforme. Le proxy précis, le client et le challenge ACME, l’hébergeur,
le domaine et les identifiants restent à définir.
[Let’s Encrypt](https://letsencrypt.org/about/)
· [Challenges ACME](https://letsencrypt.org/docs/challenge-types/)

Sources externes consultées le 19/12/2026. La cible décrit une décision
d’architecture. Le [contrôle de déploiement](../management/DEPLOY_CHECK.md#validation-en-ligne-de-u5-à-faire)
recense les vérifications à réaliser sur le serveur en ligne.

## 8. Décisions révisées

Le sujet demande que la documentation garde les décisions d'architecture **et leurs révisions**. Ce tableau relie chaque changement d'architecture de l'analyse du plan ([MVP_PLAN_REVIEW.md §3](../management/MVP_PLAN_REVIEW.md#3-analyse-de-chaque-changement), [#139](https://github.com/eric-faure-dunand/AREA/issues/139)) à la décision écrite et aux documents qui la reflètent ([#141](https://github.com/eric-faure-dunand/AREA/issues/141)).

| Changement | Avant (plan ou proposition) | Décision révisée | Où elle est consignée | Documents mis à jour |
|---|---|---|---|---|
| Hooks (révision de [#130](https://github.com/eric-faure-dunand/AREA/issues/130)) | Monolithe + **worker séparé** pour les hooks | **Monolithe modulaire seul** : planificateur dans le serveur | Section 5, [ADR-008](decisions/ADR-008-workflow-engine.md) | [HOOKS_TASKS.md](../Backend/tasks/HOOKS_TASKS.md) (H2), [CODING_STANDARDS.md](../quality/CODING_STANDARDS.md) (ARCH-7), [PERSISTANCE_SELECTION.md §14](../Backend/selection/PERSISTANCE_SELECTION.md#14-révision-du-30122026--un-seul-processus-serveur), [BACKEND_CANDIDATES.md](../Backend/selection/BACKEND_CANDIDATES.md) (C5), [C7.md §2.7](../RNCP/C7.md#27-révision--du-worker-séparé-au-monolithe-seul) |
| CH-1 : serveur | Fastify ou FastAPI selon les propositions | **NestJS**, un module par domaine | [BACKEND_SELECTION.md](../Backend/selection/BACKEND_SELECTION.md) | Section 2, ARCH-1 de [CODING_STANDARDS.md](../quality/CODING_STANDARDS.md) |
| CH-2, CH-3 : clients | Vue 3 (proposition de Soha) ; tâches d'audit prévues pour Flutter | **React + Vite** et **React Native (Expo)** | [ADR-004](decisions/ADR-004-clients-web-et-mobile.md), [FRONTEND_SELECTION.md](../selection/technologies/FRONTEND_SELECTION.md) | Section 2 |
| CH-4 : accès à la base | Prisma (proposition) | **Drizzle** et migrations SQL versionnées | [ADR-001](decisions/ADR-001-drizzle-persistence.md) | Sections 2 et 3 |
| CH-5 : builder | Canvas de nœuds reliés | **Liste d'étapes** | [ADR-005](decisions/ADR-005-forme-du-builder.md) | Section 2 (client web) |
| CH-6 : contrat | Routes codées avant leur description | **Contrat OpenAPI d'abord** | [MVP_PLAN_REVIEW.md, CH-6](../management/MVP_PLAN_REVIEW.md#ch-6--contrat-écrit-avant-le-code) | Section 3 ; écart restant ci-dessous |
| CH-7 : définition d'un workflow | Graphe de nœuds reliés par identifiant | **Forme imbriquée** versionnée | [C12.md](../RNCP/C12.md) | Section 6 ; [ADR-008](decisions/ADR-008-workflow-engine.md) |
| CH-8 : conteneurs | Rien d'écrit ; options comparées : le serveur sert le web, deux origines avec CORS, APK construit chez chaque membre | **Un conteneur par composant**, le web relaie l'API et sert l'APK ; puis `db`, `migrate` et Mailpit ajoutés | [ADR-002](decisions/ADR-002-decomposition-en-conteneurs.md), [C7.md](../RNCP/C7.md#preuve-1--décomposition-en-conteneurs) | Sections 1 à 3 |

**Écarts encore ouverts** au 30/12/2026 :

- **CH-6 et CH-7 :** [openapi.yaml](../../project/backend/openapi.yaml) décrit encore le workflow comme une liste plate `nodes`, alors que le serveur attend la forme imbriquée. Il dit aussi être généré par `npm run openapi`, script absent du serveur. Correction suivie dans [#166](https://github.com/eric-faure-dunand/AREA/issues/166).
- **ADR-008** est encore au statut « proposée » : la décision sur les hooks sera définitive quand Eric l'aura validée.

