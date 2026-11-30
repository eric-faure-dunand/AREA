# Back-end : document de sélection

## 1. Technologies considérées

Les candidats et les critères viennent de [BACKEND_CANDIDATES.md](BACKEND_CANDIDATES.md) (#14). Les résultats viennent du code exploratoire décrit dans [BACKEND_POC.md](BACKEND_POC.md) (#15).

| Candidat | Famille | Versions testées dans le PoC |
|---|---|---|
| **Node.js + TypeScript + Fastify** | Framework HTTP léger | Fastify 5.12.8, TypeScript 7.0.2, Node.js 22.22.1 |
| **Node.js + TypeScript + NestJS** | Framework structuré (modules, injection de dépendances) | NestJS 12.6.3, TypeScript 7.0.2, Node.js 22.22.1 |
| **Python + FastAPI** | Framework API asynchrone | FastAPI 0.165.0, Pydantic 2.14.4, Uvicorn 0.55.0, Python 3.14.4 |

## 2. Comparaison effectuée

Le même back-end simple a été codé dans les trois candidats ([poc/backend](../../poc/backend)) :

- `GET /items` renvoie la liste des éléments ; `POST /items` crée un élément dont le nom est obligatoire et non vide ;
- le stockage en mémoire est dans une classe séparée des routes ;
- chaque PoC a 2 tests unitaires (stockage seul) et 4 tests fonctionnels (requêtes HTTP).

Les trois PoC ont été lancés sur la même machine (Ubuntu 26.04, Node.js 22.22.1, Python 3.14.4), avec les mêmes vérifications.

### 2.1 Commandes pour reproduire

| Vérification | Fastify | NestJS | FastAPI |
|---|---|---|---|
| Dossier | `poc/backend/fastify` | `poc/backend/nestjs` | `poc/backend/fastapi` |
| Tests | `npm test` | `npm test` | `.venv/bin/pytest` |
| Lancer le serveur (port 3000) | `./run.sh` | `./run.sh` | `./run.sh` |
| Audit des dépendances | `npm audit` | `npm audit` | Non fait dans le PoC |

Requêtes envoyées à chaque serveur lancé :

```bash
curl localhost:3000/items
curl -H 'content-type: application/json' -d '{"name":"test"}' localhost:3000/items
curl -H 'content-type: application/json' -d '{"name":""}' localhost:3000/items
```

### 2.2 Tests fonctionnels : un port est-il ouvert ?

Commandes lancées dans le dossier de chaque PoC :

```bash
# Fastify : affiche « serveur à l'écoute : false »
npx tsx -e 'import { buildApp } from "./src/app.ts"; (async () => { const app = buildApp(); await app.inject({ method: "GET", url: "/items" }); console.log("serveur à l écoute :", app.server.listening); })();'

# NestJS (supertest) : affiche un numéro de port
node -e 'const http = require("http"); const request = require("supertest"); const s = http.createServer((q, r) => r.end(String(s.address() && s.address().port))); request(s).get("/").then(r => console.log("port ouvert :", r.text));'

# FastAPI : aucun « bind » affiché
.venv/bin/python -I -c 'import socket, sys; sys.path.insert(0, "."); o = socket.socket.bind; socket.socket.bind = lambda s, *a: (print("bind", a), o(s, *a))[1]; from fastapi.testclient import TestClient; from app.main import create_app; print(TestClient(create_app()).get("/items").status_code)'
```

## 3. Évaluation selon les critères de #14

Seuls les critères couverts par le PoC sont évalués. Les autres sont listés en section 3.2.

### 3.1 Critères évalués

#### C1 : API seule et Docker Compose

- **Fastify** : fonctionne en API seule ; le serveur lancé par `./run.sh` ne renvoie que du JSON.
- **NestJS** : fonctionne en API seule ; le serveur lancé par `./run.sh` ne renvoie que du JSON.
- **FastAPI** : fonctionne en API seule ; le serveur lancé par `./run.sh` ne renvoie que du JSON.
- Docker Compose : **non évalué** (non couvert par le PoC).

#### C4 : Isolation de la logique métier

- **Fastify** : la logique est dans `ItemStore` ([src/items.ts](../../poc/backend/fastify/src/items.ts)), qui n'importe rien de Fastify, et elle est testée sans HTTP ([test/items.test.ts](../../poc/backend/fastify/test/items.test.ts)). Le stockage est passé à la main à `buildApp(store)` ([src/app.ts](../../poc/backend/fastify/src/app.ts)).
- **NestJS** : la logique est dans `ItemsService` ([src/items/items.service.ts](../../poc/backend/nestjs/src/items/items.service.ts)), testée sans HTTP ([items.service.test.ts](../../poc/backend/nestjs/src/items/items.service.test.ts)). Le conteneur d'injection de NestJS fournit le service au contrôleur, sans câblage manuel : le service est déclaré dans `AppModule` ([src/app.module.ts](../../poc/backend/nestjs/src/app.module.ts)) et le contrôleur ne contient aucune logique ([items.controller.ts](../../poc/backend/nestjs/src/items/items.controller.ts)). La classe du service importe le décorateur `@Injectable` de `@nestjs/common` : elle dépend du paquet du framework.
- **FastAPI** : la logique est dans `ItemStore` ([app/items.py](../../poc/backend/fastapi/app/items.py)), qui n'importe rien de FastAPI, et elle est testée sans HTTP ([tests/test_items.py](../../poc/backend/fastapi/tests/test_items.py)). Le stockage est passé à la main à `create_app(store)` ([app/main.py](../../poc/backend/fastapi/app/main.py)).

#### C6 : Validation des workflows

Le PoC valide un corps simple et observe la forme des erreurs. Les schémas imbriqués, les types de nœuds et la validation des key paths ne sont **pas évalués**.

- **Fastify** : schéma JSON déclaré sur la route. Un nom vide est refusé avec `400` et un message en une seule chaîne : `"body/name must NOT have fewer than 1 characters"`, code `FST_ERR_VALIDATION`.
- **NestJS** : classe DTO avec décorateurs `class-validator` et `ValidationPipe`. Un nom vide est refusé avec `400` et une liste de messages : `["name should not be empty"]`.
- **FastAPI** : modèle Pydantic. Un nom vide est refusé avec `422` et une liste d'erreurs qui donne le type, l'emplacement (`["body","name"]`), le message, la valeur reçue et la contrainte (`min_length: 1`).

#### C8 : Testabilité

L'exécution en CI n'est **pas évaluée**.

- **Fastify** : `npm test` : 6/6 réussis. Les tests fonctionnels passent par `app.inject()`, **sans ouvrir de port** (section 2.2).
- **NestJS** : `npm test` : 6/6 réussis. Jest, essayé en premier, n'a pas pu charger NestJS 12 sur Node.js 22 (il exige Node.js 24.9 ou plus récent) ; les tests tournent avec le lanceur intégré à Node.js (`node:test`). Les tests fonctionnels passent par supertest, qui **ouvre un port temporaire** (section 2.2).
- **FastAPI** : `pytest` : 6/6 réussis, avec 1 avertissement de dépréciation de Starlette sur `httpx`. Les tests fonctionnels passent par `TestClient`, **sans ouvrir de port** (section 2.2).

#### S5 : Validation des entrées et substitution sûre

La substitution des données et les risques propres au langage ne sont **pas évalués**.

- **Fastify** : un nom vide et un corps sans nom sont refusés (tests « refuse un nom vide » et « refuse un corps sans nom »).
- **NestJS** : un nom vide et un corps sans nom sont refusés (mêmes tests).
- **FastAPI** : un nom vide et un corps sans nom sont refusés (mêmes tests).

#### S7 : Dépendances et correctifs

L'historique des vulnérabilités, la cadence des correctifs et le nombre de dépendances transitives ne sont **pas évalués**.

- **Fastify** : fichier de verrouillage versionné (`package-lock.json`) ; `npm audit` : 0 vulnérabilité.
- **NestJS** : fichier de verrouillage versionné (`package-lock.json`) ; `npm audit` : 0 vulnérabilité. Tant que Jest était installé, `npm audit` signalait 18 vulnérabilités modérées.
- **FastAPI** : `requirements.txt` fixe les versions des 4 dépendances directes, pas celles des dépendances transitives ; aucun audit n'a été lancé dans le PoC.

### 3.2 Critères non évalués

Ces critères ne sont pas couverts par le PoC : aucune affirmation n'est faite à leur sujet.

| Critères fonctionnels | Critères de sécurité |
|---|---|
| C2 Contrat OpenAPI | S1 Auth locale |
| C3 Test de conformité | S2 Confirmation de compte |
| C5 Worker de hooks | S3 OIDC et OAuth 2.0 |
| C7 Asynchrone et appels aux services tiers | S4 Stockage des credentials délégués |
| C9 Courbe d'apprentissage et compétences de l'équipe | S6 Secrets hors du code |
| C10 Maturité, communauté, pérennité | S8 Protections HTTP |
| C11 Performance et ressources | |

## 4. Choix final : Node.js + TypeScript + NestJS

**Justification** (critères évalués) :

- **C4** : dans le PoC, NestJS est le seul des trois candidats où le framework lui-même fournit la logique métier aux routes, par son conteneur d'injection et ses modules. Avec Fastify et FastAPI, ce câblage est écrit à la main. C'est le mécanisme d'abstraction que vise l'attendu final : la logique métier isolée derrière des abstractions.
- **C6 et S5** : la validation est déclarative (DTO + `ValidationPipe`) ; les entrées invalides sont refusées avec `400` et une liste de messages.
- **S7** : fichier de verrouillage et `npm audit` sans vulnérabilité, comme Fastify.

**Compromis acceptés** (observés dans le PoC) :

- Jest ne charge pas NestJS 12 sur Node.js 22 : les tests tournent avec `node:test` ;
- supertest ouvre un port temporaire, alors que Fastify et FastAPI testent sans port ;
- le service dépend du paquet `@nestjs/common` (décorateur `@Injectable`).
