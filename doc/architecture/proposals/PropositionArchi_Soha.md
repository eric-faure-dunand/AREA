# Proposition méthode de gestion de projet (Soha)

## 1. Organisation concrète

### 1.1 Calendrier d'un sprint (1 semaine)

| Jour | Cérémonie | Durée | Contenu |
|---|---|---|---|
| Lundi | **Sprint planning** | 45 min | Choix de l'objectif du sprint, sélection et estimation des tâches, assignation, dépendances |
| Lundi → jeudi | **Daily asynchrone** | quelques lignes | Fait / prévu / blocages, posté dans le canal de l'équipe |
| Vendredi | **Sprint review** | 30 min | Démonstration de l'incrément, chacun explique sa contribution |
| Vendredi | **Rétrospective** | 15 min | Ce qui a marché, ce qui bloque, actions suivies au sprint suivant |

Le Sprint 0 (semaine 1) est consacré au livrable du Plan : documents de sélection technologique (front, back, persistance), sélection des features additionnelles, questions architecturales, découpage des tâches et méthode.

### 1.2 Backlog et board (GitHub Projects)

- **Backlog** : issues GitHub.
- **Labels** : `server`, `web`, `mobile`, `docs`, `feature:<ID>` (par exemple `feature:ENG-RETRY`), `blocked`.
- **Champs personnalisés** : Points (Fibonacci : 1, 2, 3, 5, 8, 13), Sprint, Assigné, Dépendance.
- **Colonnes** : `Backlog` → `Sprint` → `In progress` → `Review` → `Done`.
- **Vues** : backlog priorisé, board du sprint courant, vue par personne (contrôle de la répartition), vue Insights (burndown).

### 1.3 Estimation

- Échelle de Fibonacci : 1, 2, 3, 5, 8, 13.
- Une tâche de 13 points ou plus est redécoupée avant d'entrer dans un sprint.
- La vélocité est mesurée à partir du Sprint 1 et sert à calibrer les sprints suivants.

### 1.4 Definition of Done

Une tâche est terminée lorsque :

- le code est relu et approuvé par **1 reviewer** via une pull request ;
- le linter, les tests et le build passent en CI ;
- la description OpenAPI est à jour si un endpoint change ;
- la documentation concernée (README, HOWTOCONTRIBUTE, décisions d'architecture) est mise à jour ;
- les critères d'acceptation de l'issue sont observables et démontrables.

### 1.5 Gestion du changement

Toute évolution du plan (backlog, sélection de features, décision technique) est tracée avec :

1. la raison et la preuve qui l'ont provoquée ;
2. les conséquences et le coût de la décision ;
3. la date et le sprint concerné.

Ces éléments alimentent l'analyse écrite des changements au MVP et le post-mortem final.

## 2. Décisions d'architecture dans le processus Scrum

### 2.1 Quand une décision est tracée

Une décision d'architecture est consignée dès qu'elle touche l'un de ces points :

- le choix d'une technologie (front, back, persistance, mobile) ;
- le modèle de workflow, de hooks ou de persistance ;
- l'authentification et le stockage des identifiants délégués (OAuth2 / OIDC) ;
- le contrat OpenAPI ;
- la décomposition des conteneurs Docker Compose.

### 2.2 Cycle de vie

1. **Proposition** : le membre concerné ouvre une issue `adr` ou une PR de documentation pendant le sprint.
2. **Validation** : décision prise en sprint planning (ou en review si urgente), relue par 1 reviewer comme toute PR.
3. **Enregistrement** : fichier dans `docs/architecture/decisions/`, statut `Proposée` → `Acceptée`.
4. **Révision** : si une preuve invalide la décision, un nouvel enregistrement la remplace (statut `Remplacée par ADR-XXX`) avec la raison et le coût du changement. L'ancien reste dans l'historique.
5. **Bilan** : les révisions alimentent l'analyse des changements au MVP et le post-mortem.

### 2.3 Modèle d'enregistrement

Fichier `docs/architecture/decisions/ADR-XXX-titre-court.md` :

    # ADR-XXX : Titre

    - Statut : Proposée | Acceptée | Remplacée par ADR-YYY
    - Date / Sprint :
    - Auteur(s) :

    ## Besoin
    ## Alternatives considérées
    ## Preuves (POC, benchmarks, liens vers le code d'exploration)
    ## Décision
    ## Compromis et conséquences
    ## Résultat observé (à compléter après mise en œuvre)

Ce format reprend le plan de défense individuelle attendu au Final : besoin, alternatives, preuves, décision, compromis, résultat observé.

### 2.4 Lien avec la Definition of Done

Toute PR qui change l'architecture référence l'ADR correspondant. Sans ADR, la tâche n'est pas terminée.

## 3. Stack technique proposée

> **Statut : proposition**. Chaque choix doit être confirmé (ou remplacé) par un POC pendant le Sprint 0 et consigné dans un ADR. Un choix invalidé par la preuve est révisé selon la section 2.2.

### 3.1 Vue d'ensemble

| Couche | Choix proposé | Alternatives étudiées | Preuve attendue (POC) |
|---|---|---|---|
| Serveur | **Python 3.12 + FastAPI** (Pydantic v2) | NestJS, Go, Spring Boot | Un endpoint documenté dans l'OpenAPI généré, validé par un test de conformité |
| Client web | **Vue 3 + Vite + TypeScript** | React + Vite, Svelte | Un prototype de builder avec Vue Flow (deux nœuds reliés) |
| Client mobile | **Flutter (Dart)**, cible Android | React Native, Kotlin Compose, Capacitor | Un écran avec adresse du serveur configurable, appelant l'API |
| Persistance | **PostgreSQL** (JSONB pour les définitions de workflow) | MongoDB, SQLite | Contrainte d'unicité qui bloque un événement dupliqué |
| Hooks | **Worker Python séparé** (planificateur + polling à curseur persisté) | Celery, ARQ, webhooks seuls | Un hook qui ne redéclenche pas deux fois le même événement |
| CI/CD | **GitHub Actions** | GitLab CI | Lint + tests + build sur chaque PR |
| Conteneurs | **Docker Compose** | Kubernetes (feature SYS-K8S non retenue ici) | `docker compose up` produit serveur, web et APK |

### 3.2 Bibliothèques envisagées

| Domaine | Outil | Rôle |
|---|---|---|
| Serveur | SQLAlchemy 2 + Alembic | Accès aux données et migrations |
| Serveur | Authlib | OIDC et OAuth2 |
| Serveur | argon2-cffi | Hachage des mots de passe (Argon2id) |
| Serveur | cryptography (AES-GCM) | Chiffrement des identifiants délégués |
| Serveur | pytest, Schemathesis, ruff, mypy | Tests, conformité OpenAPI, lint, typage |
| Web | vue-i18n, Vue Flow | Internationalisation, builder en canvas |
| Web | openapi-typescript | Types générés depuis l'OpenAPI |
| Web | axe-core / Lighthouse | Audit d'accessibilité |
| Mobile | dio, flutter_secure_storage | Appels HTTP, stockage sécurisé du jeton |
| Mobile | ARB (`intl`) | Internationalisation |
| Mobile | openapi-generator (Dart) | Client généré depuis l'OpenAPI |

### 3.3 Contrat OpenAPI

- FastAPI génère la description et l'interface navigable (`/docs`).
- Le fichier `openapi.json` est exporté et versionné dans le dépôt ; la CI échoue s'il diffère de la version servie.
- Schemathesis exécute des tests contre le serveur : un écart entre implémentation et description fait échouer la CI.
- Les clients web et mobile sont générés à partir de ce fichier, ce qui permet un développement en parallèle.
- Les réponses d'erreur sont déclarées dans la spec au même titre que les succès.

### 3.4 Décomposition des conteneurs (Docker Compose)

| Conteneur | Rôle | Endpoint / artefact |
|---|---|---|
| `db` | PostgreSQL | Réseau interne uniquement |
| `server` | API FastAPI + OpenAPI | _[port]_ (docs sur `/docs`) |
| `worker` | Hooks et exécution des workflows | Aucun port exposé |
| `web` | Client Vue servi en statique | _[port]_ |
| `mobile-build` | Construit l'APK Flutter et le dépose dans un volume | `./artifacts/*.apk` |

Séparer `server` et `worker` permet aux hooks de tourner sans client ouvert et de survivre à un redémarrage de l'API.

## 4. Modèles d'architecture

> **Statut : proposition à valider** lors des Sprints 0 et 1. Les décisions marquées « à confirmer » doivent devenir des ADR.

### 4.1 Modèle de workflow

Un workflow est une chaîne de nœuds parcourue dans l'ordre par le serveur après détection de l'Action.

| Type de nœud | Rôle | Successeurs |
|---|---|---|
| `trigger` | Représente l'Action | 1 |
| `reaction` | Représente une REAction | 1 (ou 0 en fin de chaîne) |
| `condition` (optionnel) | Envoie l'exécution dans l'une de deux branches | 2 (`true`, `false`) |

Règles de validité, vérifiées **à l'enregistrement** :

- un seul `trigger`, en première position ;
- chaîne normale linéaire ;
- au plus une `condition`, non imbriquée ;
- les branches terminent le workflow et ne fusionnent pas ;
- un workflow sans condition ou avec une seule réaction est valide ;
- aucun maximum structurel de réactions dans le modèle (le moteur doit en démontrer au moins 4) ;
- toute référence `{{ nœud.clé }}` vise un nœud **antérieur** et une clé **déclarée** par son type, sinon l'enregistrement est refusé.

Décisions à confirmer :

- **Branche vide** : valide, elle termine simplement le workflow.
- **Identifiants de nœud** : `trigger`, puis `node_1`, `node_2`, ... stables après enregistrement.

Exemple de définition stockée :

    {
      "version": 1,
      "nodes": [
        {"id": "trigger", "type": "trigger", "service": "gmail", "action": "new_mail", "next": "node_1"},
        {"id": "node_1", "type": "condition", "expr": {"left": "{{ trigger.subject }}", "op": "contains", "right": "facture"}, "true": "node_2", "false": "node_3"},
        {"id": "node_2", "type": "reaction", "service": "drive", "reaction": "store_file", "params": {"name": "{{ trigger.subject }}"}},
        {"id": "node_3", "type": "reaction", "service": "slack", "reaction": "send_message", "params": {"text": "Mail ignoré : {{ trigger.subject }}"}}
      ]
    }

### 4.2 Données entre nœuds

- Chaque type de nœud déclare dans le catalogue les clés qu'il peut publier (par exemple `gmail.new_mail` → `subject`, `sender`, `body`).
- La substitution **remplace uniquement des données** : aucune évaluation de code utilisateur. La condition utilise un petit ensemble d'opérateurs fermés (`equals`, `contains`, `gt`, ...), pas d'expression libre.
- **Valeur manquante à l'exécution** (à confirmer) : le nœud concerné passe en échec **sans substitution partielle**, l'étape est marquée `failed` avec la clé manquante, et le run s'arrête. Ce comportement est le même pour tous les nœuds.

### 4.3 Sémantique des échecs

| Situation | Comportement |
|---|---|
| Échec d'une REAction (erreur du service) | Étape `failed`, run `failed`, les nœuds suivants ne s'exécutent pas ; erreur conservée dans l'historique |
| Valeur manquante | Voir 4.2 |
| Jeton délégué expiré ou révoqué | Tentative de rafraîchissement ; en cas d'échec, le workflow est mis en pause et la connexion marquée « à reconnecter » |
| Crash du worker en cours de run | Au redémarrage, les runs `running` sont repris ou marqués `failed` selon la politique documentée dans un ADR |

Les retries et l'idempotence détaillés dépendent de la sélection de features (ENG-RETRY non retenue à ce stade).

### 4.4 Hooks et déduplication

- Le **worker** planifie chaque hook activé selon un intervalle et interroge le service avec un **curseur persisté** (dernier identifiant ou date traité).
- Chaque événement détecté est identifié par une clé `(hook_id, event_id)` ; l'insertion dans `seen_events` est protégée par une **contrainte d'unicité**. Si l'insertion échoue, l'événement est ignoré : le même événement ne déclenche jamais deux fois le workflow.
- La déduplication et le curseur sont en base : ils survivent à un redémarrage du worker.
- Si le service propose des webhooks, ils alimentent la même table et la même contrainte.

### 4.5 Modèle de persistance

| Table | Contenu principal | Contraintes importantes |
|---|---|---|
| `users` | id, email, nom d'utilisateur, hash Argon2id (nullable si compte externe), confirmé | email et nom uniques |
| `external_identities` | user_id, fournisseur OIDC, `sub` | unique `(fournisseur, sub)` ; lie une identité externe à un utilisateur local |
| `services` | catalogue déclaré (identifiant, version) | alimenté par le code, pas par les clients |
| `service_connections` | user_id, service, jetons OAuth2 **chiffrés**, portées, expiration | un enregistrement par (utilisateur, service) |
| `workflows` | user_id, nom, `definition` JSONB, version de schéma, `enabled` | validé à l'enregistrement |
| `hook_state` | workflow_id, curseur, prochaine échéance | un enregistrement par workflow |
| `seen_events` | hook_id, event_id, date | **unique `(hook_id, event_id)`** |
| `runs` | workflow_id, statut, début, fin, erreur | index sur `(workflow_id, début)` |
| `run_steps` | run_id, node_id, statut, données publiées, erreur | alimente l'historique affiché sur mobile |

Cycle de vie des identifiants délégués (à documenter en détail dans `auth.md`) : obtention via OAuth2, stockage chiffré, rafraîchissement automatique, révocation à la déconnexion du service ou à la suppression du compte.

OIDC répond à **qui est l'utilisateur** ; OAuth2 répond à **ce que l'application peut faire en son nom**. Les deux flux restent séparés dans le code et dans la base.

### 4.6 Isolation de la logique métier

La logique métier (moteur de workflow, déduplication, validation) vit dans un module indépendant de FastAPI. Chaque service tiers est un **connecteur** derrière une interface commune (déclarer ses Actions, REActions, clés publiées, paramètres ; détecter ; exécuter). Ajouter un service ne modifie pas le moteur : c'est ce que décrira `HOWTOCONTRIBUTE.md`.

## 5. Feature retenue : ENG-ADR (architecture decision records, catégorie 1)

| Élément | Où l'observer |
|---|---|
| Processus d'enregistrement et de révision | Section 2 de ce document |
| Modèle d'ADR | Section 2.3 et fichiers de `docs/architecture/decisions/` |
| ADR des choix majeurs (stack, workflow, persistance, auth, conteneurs) | `docs/architecture/decisions/` |
| Révisions tracées (statut `Remplacée par`) | Historique des ADR et analyse des changements au MVP |
| Lien PR ↔ ADR | Definition of Done (section 1.4 et 2.4) |

> **À vérifier** : les critères d'acceptation exacts d'ENG-ADR figurent dans le document détaillé du catalogue. Ce tableau doit être aligné sur ces critères avant le MVP, car une feature dont tous les critères ne sont pas observables ne rapporte aucun point.

Contribution à la condition **D ≥ 2 × M** : ENG-ADR vaut 1 point de difficulté. Avec 5 membres, l'objectif est D ≥ 10, il reste donc 9 points à répartir sur d'autres features, idéalement dans plusieurs domaines.